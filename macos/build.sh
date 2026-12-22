#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export CLANG_MODULE_CACHE_PATH="$TMPDIR/predilaction-swift-cache"
node scripts/build.mjs
contents="build/PredilAction.app/Contents"
icons="build/PredilAction.iconset"
mkdir -p "$contents/MacOS" "$contents/Resources/web" "$icons"
cp macos/Info.plist "$contents/"
cp -R dist/. "$contents/Resources/web/"
for n in 16 32 128 256 512; do
  rsvg-convert -w "$n" -h "$n" web/icon.svg -o "$icons/icon_${n}x${n}.png"
  rsvg-convert -w "$((2*n))" -h "$((2*n))" web/icon.svg -o "$icons/icon_${n}x${n}@2x.png"
done
iconutil -c icns "$icons" -o "$contents/Resources/PredilAction.icns"
swiftc -O -target arm64-apple-macosx15.0 -module-cache-path "$CLANG_MODULE_CACHE_PATH" macos/main.swift macos/Reminders.swift macos/ReminderPlan.swift -o "$contents/MacOS/PredilAction"
codesign --force --sign - --identifier local.predilaction.desktop build/PredilAction.app
codesign --verify --strict build/PredilAction.app
