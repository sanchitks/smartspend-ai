#!/usr/bin/env bash
# Opens an APK on an emulator and fails if it crashes or never shows the login screen.
# (Release builds don't send the app's console messages to logcat, so this reads the screen's text instead.)
set -uo pipefail
APK=$1
PKG=io.github.sanchitks.smartspend
OUT=smoke-out
mkdir -p "$OUT"
adb install -r "$APK" || { echo "FAILED: install"; exit 1; }
adb logcat -c
adb shell am start -W -n "$PKG/.MainActivity"
shown=0
for _ in $(seq 1 30); do
  sleep 3
  if adb logcat -d | grep -q "FATAL EXCEPTION"; then break; fi
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  if adb shell cat /sdcard/ui.xml 2>/dev/null | grep -qi 'text="Log in"\|content-desc="Log in"\|Welcome back'; then shown=1; break; fi
done
adb exec-out screencap -p > "$OUT/screen.png"
adb shell cat /sdcard/ui.xml > "$OUT/ui.xml" 2>/dev/null || true
adb logcat -d > "$OUT/logcat.txt"
pid=$(adb shell pidof "$PKG" | tr -d '\r')
echo "process: ${pid:-not running}"
if grep -q "FATAL EXCEPTION" "$OUT/logcat.txt"; then
  echo "FAILED: the app crashed"
  grep -A40 "FATAL EXCEPTION" "$OUT/logcat.txt" | head -60
  exit 1
fi
if [ "$shown" != 1 ] || [ -z "$pid" ]; then
  echo "FAILED: the login screen never appeared"
  grep -E "chromium|Capacitor|CapgoUpdater" "$OUT/logcat.txt" | tail -30
  exit 1
fi
echo "The app opened and shows the login screen."
