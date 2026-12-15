#!/bin/bash
# Double-click friendly: clear quarantine on /Applications/EKD Connect.app
cd "$(dirname "$0")"
APP="/Applications/EKD Connect.app"
if [ ! -d "${APP}" ]; then
  osascript -e 'display dialog "Copy EKD Connect.app to Applications first (from the DMG), then run Fix Gatekeeper again." buttons {"OK"} default button 1 with title "EKD Connect"'
  exit 1
fi
if [ -x "./macos-unquarantine.sh" ]; then
  ./macos-unquarantine.sh "${APP}"
elif [ -x "../macos-unquarantine.sh" ]; then
  ../macos-unquarantine.sh "${APP}"
else
  /usr/bin/xattr -cr "${APP}" || true
  /usr/bin/codesign --force --deep -s - "${APP}"
  /usr/bin/open "${APP}"
fi
