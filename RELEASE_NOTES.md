# EKD Connect Desktop — release notes

## macOS first open (unsigned / expired Apple cert)

Until Apple Developer ID + notarization are renewed, macOS may say the app is
**“damaged”** and suggest moving it to the Trash. That is Gatekeeper quarantine
on an unsigned download — not a corrupt file.

**Do this after download:**

1. Open the DMG and **copy `EKD Connect.app` into Applications** (do not open it from the DMG).
2. In Terminal:

```bash
xattr -cr "/Applications/EKD Connect.app"
codesign --force --deep -s - "/Applications/EKD Connect.app"
open "/Applications/EKD Connect.app"
```

Or run the helper from this repo / release extras:

```bash
bash scripts/macos-unquarantine.sh "/Applications/EKD Connect.app"
```

3. If macOS still blocks: **System Settings → Privacy & Security → Open Anyway**.

This path is **not** notarized. Paid Apple signing will replace it.

## Windows / Linux

Use the installers from GitHub Releases. Windows may show SmartScreen **More info → Run anyway** until Authenticode signing is enabled.

## Updates

In-app updater uses the Tauri minisign feed (`latest.json`). See `docs/signing.md`.
