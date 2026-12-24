#!/bin/bash
# Installs build/PredilAction.app and opens it. The old copy cancels its own reminders first,
# because macOS would still deliver them and the new build couldn't stop it.
set -euo pipefail
cd "$(dirname "$0")/.."
new="build/PredilAction.app"
app="/Applications/PredilAction.app"
staged="/Applications/PredilAction-new.app"
[ -d "$new" ] || { echo "Run macos/build.sh first."; exit 1; }
codesign --verify --strict "$new"

if pgrep -x PredilAction >/dev/null; then
  osascript -e 'tell application id "local.predilaction.desktop" to quit' || true
  for _ in {1..20}; do pgrep -x PredilAction >/dev/null || break; sleep 0.5; done
  if pgrep -x PredilAction >/dev/null; then echo "PredilAction is still open. Quit it, then try again."; exit 1; fi
fi

rm -rf "$staged"
ditto "$new" "$staged"
if [ -d "$app" ]; then
  if [ "$(defaults read "$app/Contents/Info" PredilClearsReminders 2>/dev/null)" = 1 ]; then
    "$app/Contents/MacOS/PredilAction" --clear-reminders || echo "Couldn’t clear the old version’s reminders. Some may still appear."
  else
    echo "The old version can’t clear its reminders. Ones it already scheduled may still appear."
  fi
  ditto -c -k --keepParent "$app" build/PredilAction-previous.zip
  rm -rf "$app"
fi
mv "$staged" "$app"
open "$app"
echo "Installed PredilAction $(defaults read "$app/Contents/Info" CFBundleShortVersionString)"
