# Desktop signing & in-app updates

Repository: `ekdekdekd/connect-desktop`

## How in-app updates work

1. Tag a release `vMAJOR.MINOR.PATCH` matching `src-tauri/tauri.conf.json` / `package.json` / `src/version.ts`.
2. CI builds signed installers (`createUpdaterArtifacts`) with `TAURI_SIGNING_PRIVATE_KEY`.
3. `scripts/prepare-desktop-release.mjs` publishes `latest.json`, `.sig` files, installers, and `SHA256SUMS.txt`.
4. Installed apps poll  
   `https://github.com/ekdekdekd/connect-desktop/releases/latest/download/latest.json`  
   on launch (silent), every 3 hours, on window resume, and from **Settings → Check for updates**.
5. The user confirms download + restart; Windows uses passive NSIS install (app-only restart).

Windows is the primary shipped target today; macOS/Linux updater platforms are included in `latest.json` when those CI artifacts exist.

## Secrets (names only — never commit values)

Set with `gh secret set` after `gsu ekdekdekd`:

| Secret | Required | Purpose |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | **Yes** for tagged releases | Minisign private key for updater `.sig` / `latest.json` |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | If the key is encrypted | Password for the Tauri key (empty OK) |
| `APPLE_CERTIFICATE` | Optional | Base64 `.p12` for macOS notarization |
| `APPLE_CERTIFICATE_PASSWORD` | Optional | `.p12` password |
| `APPLE_ID` / `APPLE_TEAM_ID` / `APPLE_APP_SPECIFIC_PASSWORD` | Optional | Notarization |
| `WINDOWS_CERTIFICATE` / `WINDOWS_CERTIFICATE_PASSWORD` | Optional | Windows Authenticode |

On macOS the signature is applied by Tauri while it packs the installers. With the five Apple secrets the app is signed with the Developer ID and notarized; without them it gets an ad-hoc signature. `WINDOWS_CERTIFICATE` is reserved: the workflow does not use it yet, so Windows shows an "unknown publisher" warning.

Workflow: `.github/workflows/desktop-release.yml` on tags `v*`. Missing updater key fails validate; Apple/Windows Authenticode stay optional.

## macOS Gatekeeper interim (no / expired Apple cert)

Without Developer ID + notarization, Chrome/Safari quarantine can make macOS say
**“EKD Connect.app is damaged… Move to the Trash.”** That is Gatekeeper, not a bad download.

**Supported workaround** (same idea as AndVPN): copy the app to `/Applications`, clear quarantine, optional ad-hoc sign, then open — see `scripts/macos-unquarantine.sh` and `RELEASE_NOTES.md`.

CI when Apple secrets are missing: **ad-hoc** `codesign --force --deep -s -` on the `.app` after build. That is **not** notarized; users still run `xattr` / the helper once after download.

```bash
# After copying EKD Connect.app into Applications:
bash scripts/macos-unquarantine.sh "/Applications/EKD Connect.app"
# or:
xattr -cr "/Applications/EKD Connect.app"
codesign --force --deep -s - "/Applications/EKD Connect.app"
open "/Applications/EKD Connect.app"
```

## Generate / rotate the updater keypair

```powershell
gsu ekdekdekd
npx tauri signer generate -w $env:USERPROFILE\.tauri\ekd-connect-updater.key
# Put the printed public key into src-tauri/tauri.conf.json → plugins.updater.pubkey
gh secret set TAURI_SIGNING_PRIVATE_KEY -R ekdekdekd/connect-desktop < $env:USERPROFILE\.tauri\ekd-connect-updater.key
# Optional:
# gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD -R ekdekdekd/connect-desktop
```

The public key currently embedded in `tauri.conf.json` must match the private key stored as `TAURI_SIGNING_PRIVATE_KEY`. Losing the private key breaks updates for already-shipped builds (users would need a fresh manual install).

A keypair matching the committed pubkey was generated locally at `%USERPROFILE%\.tauri\ekd-connect-updater.key` (never commit it). After `gsu ekdekdekd` + `gsu token ekdekdekd github` (or `gh auth login`), set:

```powershell
Get-Content -Raw $env:USERPROFILE\.tauri\ekd-connect-updater.key | gh secret set TAURI_SIGNING_PRIVATE_KEY -R ekdekdekd/connect-desktop
```

Until that secret is on the repo, tagged release CI fails validate and in-app updates cannot ship signed artifacts.
