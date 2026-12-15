# Desktop signing secrets

Repository: `ekdekdekd/connect-desktop`

Set these with `gh secret set` (never commit values):

| Secret | Required | Purpose |
| --- | --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | Yes for tagged releases | Tauri updater / artifact signing key |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | If key is encrypted | Password for the Tauri key |
| `APPLE_CERTIFICATE` | Optional | Base64 `.p12` for macOS notarization |
| `APPLE_CERTIFICATE_PASSWORD` | Optional | `.p12` password |
| `APPLE_ID` / `APPLE_TEAM_ID` / `APPLE_APP_SPECIFIC_PASSWORD` | Optional | Notarization |
| `WINDOWS_CERTIFICATE` / `WINDOWS_CERTIFICATE_PASSWORD` | Optional | Windows Authenticode |

Workflow: `.github/workflows/desktop-release.yml` on tags `v*`.

Until signing material exists locally, leave secrets unset and publish unsigned prerelease assets manually with `gh release upload`.
