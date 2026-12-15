#!/bin/bash
# CI helper: ad-hoc sign macOS .app when no Apple Developer ID is configured.
# Not notarized — never claim Gatekeeper-clean without Apple secrets.
set -euo pipefail

ROOT="${1:-.}"
APP="$(find "${ROOT}/src-tauri/target" -type d -name 'EKD Connect.app' -print -quit 2>/dev/null || true)"
if [ -z "${APP}" ]; then
  APP="$(find "${ROOT}/src-tauri/target" -type d -name '*.app' -print -quit 2>/dev/null || true)"
fi
if [ -z "${APP}" ] || [ ! -d "${APP}" ]; then
  echo "::error::No .app bundle found under src-tauri/target" >&2
  exit 1
fi

echo "Ad-hoc codesign: ${APP}"
/usr/bin/codesign --force --deep -s - "${APP}"
/usr/bin/codesign -dv --verbose=2 "${APP}" 2>&1 | tee /tmp/ekd-connect-codesign.txt || true
if grep -qi "Authority=Developer ID" /tmp/ekd-connect-codesign.txt 2>/dev/null; then
  echo "Developer ID present — leaving as-is."
else
  echo "::warning::Signed with ad-hoc identity only. Users must run scripts/macos-unquarantine.sh after download (xattr). Not notarized."
fi

# Embed Fix Gatekeeper helper next to the .app if a writable staging dir is used later.
HELPER_SRC="$(cd "$(dirname "$0")/.." && pwd)/macos-unquarantine.sh"
if [ -f "${HELPER_SRC}" ]; then
  STAGE="$(dirname "${APP}")"
  cp "${HELPER_SRC}" "${STAGE}/macos-unquarantine.sh"
  chmod +x "${STAGE}/macos-unquarantine.sh"
  # Double-clickable wrapper for Finder users
  cat > "${STAGE}/Fix Gatekeeper.command" <<'EOF'
#!/bin/bash
cd "$(dirname "$0")"
APP_DIR="$(find . -maxdepth 2 -type d -name 'EKD Connect.app' -print -quit)"
if [ -z "${APP_DIR}" ]; then
  osascript -e 'display dialog "Copy EKD Connect.app to /Applications, then run:\n\n  bash macos-unquarantine.sh \"/Applications/EKD Connect.app\"" buttons {"OK"} default button 1 with title "EKD Connect"'
  exit 1
fi
bash ./macos-unquarantine.sh "$(cd "${APP_DIR}" && pwd)"
EOF
  chmod +x "${STAGE}/Fix Gatekeeper.command"
fi
