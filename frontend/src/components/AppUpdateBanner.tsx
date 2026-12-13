import { Download, X } from "lucide-react";
import { useEffect, useState } from "react";

import { ANDROID_APK_URL, onNewAppVersion } from "../lib/liveUpdate";

/** Shown in the Android app when an update needs a new APK (most updates arrive by themselves). */
export function AppUpdateBanner() {
  const [version, setVersion] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => onNewAppVersion(setVersion), []);
  if (!version || dismissed) return null;
  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-lg"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium text-ink">SmartSpend AI {version} is available</p>
        <p className="mt-1 text-sm text-ink-2">This update needs a new download. Your account and records stay as they are.</p>
        <a
          href={ANDROID_APK_URL}
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:bg-brand-hover"
        >
          <Download className="size-4" aria-hidden /> Download update
        </a>
      </div>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="rounded-lg p-1 text-muted hover:bg-canvas"
        aria-label="Not now"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
