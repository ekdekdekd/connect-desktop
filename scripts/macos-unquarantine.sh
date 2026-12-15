#!/bin/bash
# Clear Gatekeeper quarantine on EKD Connect (unsigned / expired Apple cert interim).
# Run AFTER copying the .app to a writable location (e.g. /Applications).
# Do not claim notarization — this only strips download quarantine + optional ad-hoc sign.
#
# Usage:
#   ./scripts/macos-unquarantine.sh
#   ./scripts/macos-unquarantine.sh "/Applications/EKD Connect.app"
#   ./scripts/macos-unquarantine.sh --no-codesign "/path/to/EKD Connect.app"
set -euo pipefail

DO_CODESIGN=1
APP=""

while [ $# -gt 0 ]; do
  case "$1" in
    --no-codesign) DO_CODESIGN=0; shift ;;
    -h|--help)
      sed -n '2,12p' "$0"
      exit 0
      ;;
    *)
      APP="$1"
      shift
      ;;
  esac
done

if [ -z "${APP}" ]; then
  for candidate in \
    "/Applications/EKD Connect.app" \
    "${HOME}/Applications/EKD Connect.app" \
    "${HOME}/Downloads/EKD Connect.app"
  do
    if [ -d "${candidate}" ]; then
      APP="${candidate}"
      break
    fi
  done
fi

if [ -z "${APP}" ] || [ ! -d "${APP}" ]; then
  echo "EKD Connect.app not found." >&2
  echo "Pass the path, e.g.:" >&2
  echo "  $0 \"/Applications/EKD Connect.app\"" >&2
  exit 1
fi

# Resolve to absolute path
APP="$(cd "$(dirname "${APP}")" && pwd)/$(basename "${APP}")"

case "${APP}" in
  /Volumes/*)
    echo "Refusing to modify an app on a mounted DMG (read-only / re-quarantined)." >&2
    echo "Copy EKD Connect.app to /Applications first, then re-run this script." >&2
    exit 1
    ;;
esac

echo "Clearing quarantine on: ${APP}"
/usr/bin/xattr -cr "${APP}" >/dev/null 2>&1 || true
/usr/bin/xattr -dr com.apple.quarantine "${APP}" >/dev/null 2>&1 || true

if [ "${DO_CODESIGN}" -eq 1 ]; then
  # Ad-hoc identity only — not Developer ID / notarized.
  # Clear quarantine BEFORE signing; ad-hoc + leftover quarantine can still show "damaged".
  echo "Ad-hoc codesign (local identity '-')…"
  /usr/bin/codesign --force --deep -s - "${APP}" >/dev/null
fi

LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
if [ -x "${LSREGISTER}" ]; then
  "${LSREGISTER}" -f "${APP}" >/dev/null 2>&1 || true
fi

echo "Opening EKD Connect…"
/usr/bin/open "${APP}"

echo
echo "If macOS still blocks: System Settings → Privacy & Security → Open Anyway."
echo "Apple Developer ID + notarization will replace this interim path later."
