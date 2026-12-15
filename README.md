# EKD Connect — Desktop

Desktop app for [EKD Connect](https://connect.ekddigital.com) — same meetings as web and mobile.

Production API: `https://connect.ekddigital.com/v1` (release builds). Dev default: `http://127.0.0.1:8080/v1`.

## Screenshots

![Home](docs/screenshots/desktop-home.png)

| Screen | Path |
| --- | --- |
| Home | `docs/screenshots/desktop-home.png` |
| Join | `docs/screenshots/desktop-join.png` |

## Run

```bash
npm install
npm run tauri dev    # Full desktop shell (recommended)
npm run dev          # UI only in browser
```

Optional override: `VITE_EKD_API_BASE=https://connect.ekddigital.com/v1`

Release build (Windows installer under `src-tauri/target/release/bundle/`):

```bash
npm run tauri build
```

## macOS — “damaged / Move to Trash”

Until Apple notarization is renewed, Gatekeeper may block the download. Copy
`EKD Connect.app` into **Applications**, then:

```bash
xattr -cr "/Applications/EKD Connect.app"
codesign --force --deep -s - "/Applications/EKD Connect.app"
open "/Applications/EKD Connect.app"
```

Or: `bash scripts/macos-unquarantine.sh "/Applications/EKD Connect.app"`.  
Details: `RELEASE_NOTES.md`, `docs/signing.md`. This is **not** notarized.

## In-app updates

Tagged releases publish a Tauri updater feed (`latest.json` + signed installers). The app checks GitHub Releases on launch and from **Settings → Check for updates**, then downloads and installs without a manual exe download. See `docs/signing.md`.

## Identity

`ekdekdekd/connect-desktop` · always `gsu ekdekdekd` before commit/push.

Releases: https://github.com/ekdekdekd/connect-desktop/releases
