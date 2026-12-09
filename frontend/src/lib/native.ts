// Behaviour that only applies inside the Android and iOS apps (Capacitor). On the website every check here is false.
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";

export const isNativeApp = Capacitor.isNativePlatform();

/** Android's back button: go back a page, or leave the app from the first screen. */
export function setUpNativeApp() {
  if (!isNativeApp) return;
  void App.addListener("backButton", ({ canGoBack }) => {
    const dialog = document.querySelector("dialog[open]");
    if (dialog) {
      dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
    } else if (canGoBack) {
      window.history.back();
    } else {
      void App.exitApp();
    }
  });
}
