// Live updates for the Android/iOS apps: new versions of the screens arrive without reinstalling.
//
// Every push to main publishes the app's web files on the website, next to a small file named after the app's
// native fingerprint (see appBundleInfo in vite.config.ts):  <site>/app-updates/<fingerprint>.json
// The app reads the file for its own fingerprint. If it names a different build, the app downloads the zip in the
// background (checked against its SHA-256) and switches to it the next time the app goes to the background or is
// reopened. A new build that fails to start within 10 seconds is rolled back by the plugin and never retried.
//
// When there's no file for the app's fingerprint, the newest web code needs a newer APK; the app then compares its
// version with the latest GitHub release and offers the download (AppUpdateBanner).
import { App } from "@capacitor/app";
import { Capacitor, CapacitorHttp } from "@capacitor/core";
import { CapacitorUpdater } from "@capgo/capacitor-updater";

import { isNativeApp } from "./native";

export const BUNDLE_ID = __APP_BUNDLE_ID__;
const FINGERPRINT = __APP_NATIVE_FINGERPRINT__;
const UPDATE_BASE_URL = __APP_UPDATE_BASE_URL__;
const LATEST_RELEASE_API = "https://api.github.com/repos/sanchitks/smartspend-ai/releases/latest";
export const ANDROID_APK_URL = "https://github.com/sanchitks/smartspend-ai/releases/latest/download/SmartSpend-AI.apk";
const RECHECK_AFTER_MS = 30 * 60 * 1000;

interface Manifest {
  id: string;
  url: string;
  sha256: string;
}

let lastCheck = 0;
let checking = false;
let newAppVersion: string | null = null;
const listeners = new Set<(version: string | null) => void>();

/** Called with the version number of a newer APK when the app itself needs replacing. */
export function onNewAppVersion(listener: (version: string | null) => void): () => void {
  listeners.add(listener);
  listener(newAppVersion);
  return () => listeners.delete(listener);
}

export function startLiveUpdates() {
  if (!isNativeApp) return;
  // Tells the plugin this build started properly; without it, a new build is rolled back after 10 seconds.
  void CapacitorUpdater.notifyAppReady();
  console.info(`[live-update] running ${BUNDLE_ID} (native ${FINGERPRINT})`);
  if (!UPDATE_BASE_URL) return;
  void check();
  void App.addListener("resume", () => {
    if (Date.now() - lastCheck > RECHECK_AFTER_MS) void check();
  });
}

/** Native HTTP: not limited by the page's Content-Security-Policy, and no CORS needed. */
async function getJson(url: string): Promise<{ status: number; data: unknown }> {
  const sep = url.includes("?") ? "&" : "?";
  const res = await CapacitorHttp.get({
    url: `${url}${sep}t=${Date.now()}`, // GitHub Pages caches files for 10 minutes
    headers: { accept: "application/json" },
    connectTimeout: 15000,
    readTimeout: 15000,
  });
  const data = typeof res.data === "string" ? safeParse(res.data) : res.data;
  return { status: res.status, data };
}

function safeParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function isManifest(m: unknown): m is Manifest {
  if (!m || typeof m !== "object") return false;
  const { id, url, sha256 } = m as Record<string, unknown>;
  return (
    typeof id === "string" &&
    /^[A-Za-z0-9._-]{1,40}$/.test(id) &&
    typeof url === "string" &&
    url.startsWith(UPDATE_BASE_URL) && // only ever download from our own site
    typeof sha256 === "string" &&
    /^[0-9a-f]{64}$/.test(sha256)
  );
}

async function check() {
  if (checking) return;
  checking = true;
  lastCheck = Date.now();
  try {
    const res = await getJson(`${UPDATE_BASE_URL}${FINGERPRINT}.json`);
    if (res.status === 404) {
      await checkForNewApp();
      return;
    }
    if (res.status !== 200 || !isManifest(res.data)) return;
    const latest = res.data;
    if (latest.id === BUNDLE_ID) return;

    const { bundles } = await CapacitorUpdater.list();
    const known = bundles.find((b) => b.version === latest.id && b.status !== "deleted" && b.status !== "deleting");
    if (known?.status === "error") {
      console.warn(`[live-update] ${latest.id} failed to start before; staying on ${BUNDLE_ID}`);
      return;
    }
    if (known?.status === "downloading") return;
    const bundle =
      known ?? (await CapacitorUpdater.download({ url: latest.url, version: latest.id, checksum: latest.sha256 }));
    await CapacitorUpdater.next({ id: bundle.id });
    console.info(`[live-update] ready: ${latest.id} (applies next time the app is in the background)`);
  } catch (e) {
    console.warn("[live-update] check failed", e instanceof Error ? e.message : String(e));
  } finally {
    checking = false;
  }
}

/** The web code needs a newer APK: offer it if the latest release is newer than this app. */
async function checkForNewApp() {
  if (Capacitor.getPlatform() !== "android") return;
  const [{ version }, res] = await Promise.all([App.getInfo(), getJson(LATEST_RELEASE_API)]);
  const tag = (res.data as { tag_name?: unknown } | null)?.tag_name;
  const latest = typeof tag === "string" ? tag.replace(/^v/, "") : "";
  if (res.status === 200 && isNewer(latest, version)) {
    newAppVersion = latest;
    listeners.forEach((l) => l(latest));
  }
}

function isNewer(candidate: string, current: string): boolean {
  const a = candidate.split(".").map(Number);
  const b = current.split(".").map(Number);
  if (!a.length || a.some(Number.isNaN)) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d > 0;
  }
  return false;
}
