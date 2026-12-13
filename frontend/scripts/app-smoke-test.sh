#!/usr/bin/env bash
# Opens an installed APK on an emulator and fails if it crashes or never shows its screens.
set -uo pipefail
APK=$1
PKG=io.github.sanchitks.smartspend
OUT=smoke-out
mkdir -p "$OUT"
adb install -r "$APK" || { echo "FAILED: install"; exit 1; }
adb logcat -c
adb shell am start -W -n "$PKG/.MainActivity"
ok=0
for _ in $(seq 1 30); do
  sleep 2
  if adb logcat -d | grep -q "FATAL EXCEPTION"; then break; fi
  if adb logcat -d -s Capacitor/Console:* | grep -q "\[live-update\] running"; then ok=1; break; fi
done
sleep 8
adb exec-out screencap -p > "$OUT/screen.png"
adb logcat -d > "$OUT/logcat.txt"
pid=$(adb shell pidof "$PKG" | tr -d '\r')
echo "process: ${pid:-not running}"
if grep -q "FATAL EXCEPTION" "$OUT/logcat.txt"; then
  echo "FAILED: the app crashed"
  grep -A40 "FATAL EXCEPTION" "$OUT/logcat.txt" | head -60
  exit 1
fi
grep -E "Capacitor/Console|CapgoUpdater.*(🔴|error)|AndroidRuntime" "$OUT/logcat.txt" | tail -25
if [ "$ok" != 1 ] || [ -z "$pid" ]; then echo "FAILED: the app's screens never started"; exit 1; fi
echo "The app opened."
