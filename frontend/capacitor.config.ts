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
  },
};

export default config;
