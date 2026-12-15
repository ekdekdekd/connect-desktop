# EKD Connect Desktop — tracking

See parent `../TRACKING.md`.

**Product:** https://connect.ekddigital.com  
**Repo:** https://github.com/ekdekdekd/connect-desktop · `gsu ekdekdekd`

## Architecture
- Media via same API as web: self-hosted LiveKit OSS JWT (`LIVEKIT_*` on API host only). No LiveKit Cloud dependency in the client.

## Done
- Join passcode parity: prejoin passcode field + `joinErrors.ts` for `EKDC-MEET-019` (no raw “check the invitation”)
- Join parses canonical `/j/{meetingId}?pwd=` PMI links; personal-room + claim-host API helpers
- **In-app auto-update (AndVPN parity):** `tauri-plugin-updater` + `tauri-plugin-process`; silent launch/periodic/resume checks; Settings → Check for updates; download + restart card; release workflow publishes `latest.json` + `.sig` (see `docs/signing.md`)
- **LiveKit room parity:** `livekit-client` + `src/room/{useLiveRoom,RoomView,protocol}` — mute/camera/hand/chat/remote tiles when API `media.mode=live`
- **Google desktop OAuth return (v0.1.4):** `ekd-connect://` deep-link + single-instance; start `GET /v1/auth/google?client=desktop`; web `/auth/callback?client=desktop` opens the app with the bearer token

## Meeting capability matrix

| Join | Mute | Cam | Remote A/V | Chat |
| --- | --- | --- | --- | --- |
| done | done | done | done (needs LIVEKIT_*) | done |

Release: bump to **0.1.1** (LiveKit room controls). Tag `v0.1.1` triggers desktop-release workflow (needs `TAURI_SIGNING_PRIVATE_KEY`).

## Next
- Screen share + reactions parity with web
- Full Personal Room settings UI (API ready in connect-web)
- Confirm `TAURI_SIGNING_PRIVATE_KEY` is set on the repo so tagged releases can sign updater artifacts
