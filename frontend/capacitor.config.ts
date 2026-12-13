import type { CapacitorConfig } from "@capacitor/cli";

// The Android and iOS apps package the same React build as the website (`npm run build:mobile`) and talk to the
// same API. Their web origins are https://localhost (Android) and capacitor://localhost (iOS); both must be listed in
// the API's CORS_ALLOWED_ORIGINS.
const config: CapacitorConfig = {
  appId: "io.github.sanchitks.smartspend",
  appName: "SmartSpend AI",
  webDir: "dist",
  android: {
    // Never load plain-http content inside the app.
    allowMixedContent: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 800,
      backgroundColor: "#0e6b58",
      showSpinner: false,
    },
    SystemBars: {
      insetsHandling: "native",
      initialViewportFitValueHint: "cover",
      style: "LIGHT",
    },
    // Live updates (src/lib/liveUpdate.ts): the app itself checks our GitHub Pages site and downloads new web
    // bundles. The plugin's own cloud service is not used: no update checks, channels or statistics go to Capgo.
    CapacitorUpdater: {
      autoUpdate: false,
      updateUrl: "",
      channelUrl: "",
      statsUrl: "",
      // A new bundle must start and call notifyAppReady() within 10 s, or the app goes back to the previous one.
      appReadyTimeout: 10000,
      // Keep failed bundles marked as failed, so the same broken update is never downloaded again.
      autoDeleteFailed: false,
      autoDeletePrevious: true,
      // Installing a new APK drops downloaded bundles, so the APK's own (newer) files are used.
      resetWhenUpdate: true,
    },
  },
};

export default config;
