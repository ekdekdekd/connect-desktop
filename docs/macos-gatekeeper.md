# macOS Gatekeeper (unsigned interim)

Apple Developer ID / notarization is **not** active yet (cert expired / unpaid renewal).
Unsigned downloads can show **"… is damaged and can't be opened. You should move it to the Trash."** — that is Gatekeeper quarantine, not a corrupt file.

## Open the current build now (Terminal on Mac)

Copy `EKD Connect.app` to **Applications** first (do not leave it only on a mounted DMG), then:

```bash
# 1) Clear quarantine
xattr -cr "/Applications/EKD Connect.app"
xattr -dr com.apple.quarantine "/Applications/EKD Connect.app"

# 2) Ad-hoc sign (local identity; NOT notarized)
codesign --force --deep -s - "/Applications/EKD Connect.app"

# 3) Open
open "/Applications/EKD Connect.app"
```

Or use the helper (same steps):

```bash
curl -fsSL -o /tmp/macos-unquarantine.sh \
  https://raw.githubusercontent.com/ekdekdekd/connect-desktop/main/scripts/macos-unquarantine.sh
chmod +x /tmp/macos-unquarantine.sh
/tmp/macos-unquarantine.sh "/Applications/EKD Connect.app"
```

If macOS still blocks: **System Settings → Privacy & Security → Open Anyway**.

## What CI ships

When Apple secrets are missing, release builds **ad-hoc sign** the `.app` and publish the unquarantine script. We **never** claim notarization in release notes until Developer ID + notarytool succeed.
