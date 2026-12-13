#!/usr/bin/env bash
# End-to-end test of live updates on an Android emulator (run by .github/workflows/live-update-test.yml).
# The test APK contains build "test-a"; a local web server (the emulator reaches it at 10.0.2.2:8080) offers
# build "test-b", then a broken build "test-c" that never starts properly and must be rolled back.
set -euo pipefail
PKG=io.github.sanchitks.smartspend
APK=frontend/android/app/build/outputs/apk/debug/app-debug.apk
SERVE=live-update-serve
FP=$(cat "$SERVE/fingerprint")

console() { adb logcat -d -s Capacitor/Console:* 2>/dev/null || true; }
wait_for() {
  local pattern=$1
  for _ in $(seq 1 60); do
    if console | grep -q -- "$pattern"; then echo "  ok: $pattern"; return 0; fi
    sleep 2
  done
  echo "FAILED waiting for: $pattern"
  adb logcat -d | grep -iE "Capacitor|CapgoUpdater|Capacitor-updater|live-update" | tail -120
  exit 1
}
fresh_launch() {
  adb shell am force-stop "$PKG"
  adb logcat -c
  adb shell am start -W -n "$PKG/.MainActivity" >/dev/null
}
to_background() {
  adb shell input keyevent KEYCODE_HOME
  sleep 6
}

echo "1. Install the APK (build test-a) and start it"
adb install -r "$APK" >/dev/null
cp "$SERVE/manifest-b.json" "$SERVE/$FP.json"
fresh_launch
wait_for "running test-a"
wait_for "ready: test-b"

echo "2. Leave the app, then open it again: it should now run test-b"
to_background
fresh_launch
wait_for "running test-b"

echo "3. Publish a broken build (test-c): it must be rolled back to test-b"
cp "$SERVE/manifest-c.json" "$SERVE/$FP.json"
fresh_launch
wait_for "running test-b"
wait_for "ready: test-c"
to_background
adb logcat -c
adb shell am start -W -n "$PKG/.MainActivity" >/dev/null
sleep 25   # test-c never calls notifyAppReady; the plugin gives up after 10 s and goes back
wait_for "running test-b"

echo "4. Open the app again: test-c must not be downloaded a second time"
fresh_launch
wait_for "running test-b"
wait_for "test-c failed to start before"

echo "5. No update file for this app's fingerprint: nothing is downloaded and the app keeps working"
rm "$SERVE/$FP.json"
fresh_launch
wait_for "running test-b"
sleep 8
if console | grep -q "ready:"; then echo "FAILED: downloaded something without an update file"; exit 1; fi
echo "All live-update checks passed."
