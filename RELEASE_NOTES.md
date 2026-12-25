# EKD Connect Desktop — release notes

## v0.1.19

- Safer Google sign-in: the app only accepts a sign-in that it started itself.

## v0.1.18

- A moving banner tells you when a new version is ready; one tap downloads it, installs it and restarts the app. It never restarts during a meeting.
- Settings now has an About section with the installed version and Check for updates.

## v0.1.17

- Every screen now uses the full window, and the app works in windows down to 600 by 480.
- Shared screens are shown whole, and the camera comes back when sharing stops.
- See your camera and check your microphone before joining.
- Schedule a meeting with a start time, passcode and waiting room.
- Up to 5 by 5 people per page in a meeting.
- New "Original sound" setting for music and instruments.
- Mac: the app now asks for camera and microphone access, and there is a version for Intel Macs.

## v0.1.16

- Add a privacy-conscious network diagnostics export for LiveKit connection and media statistics.
- Export connection state, participant count, selected ICE route and RTT when available, plus per-track traffic, packet-loss, jitter, and frame counters.
- Exclude signaling payloads, room tokens, participant identities, and IP addresses from the exported report.

## v0.1.15

- Keep the media room alive when mute, camera, or hand state changes; reconnect only when the room connection actually changes.
- Keep camera track elements attached across room renders and show accurate connected/reconnecting/disconnected status.

## v0.1.14

- Show Personal Meeting ID loading, service errors, and expired sessions accurately, with a retry action when the personal room is unavailable.
- Make the New Meeting dialog draggable while keeping it within the window and leaving its controls usable.

## v0.1.13

- Refine the desktop logo presentation on the sidebar and remove the redundant product/version subtitle from the workspace header.

## v0.1.12

- Replace the website-style desktop home with a native-style workspace, persistent navigation, and a dedicated meetings list.
- Use the canonical EKD Connect logo for desktop app icons, installer icons, and website favicons.

## v0.1.11

- Adapt the meeting gallery to the available space and paginate participants when they cannot all fit.
- Center gallery tiles and participant names within the available gallery area.
- Use the signed-in account name by default; remember guest names locally and use “Connect User” when no guest name is available.

## v0.1.10

- Restore the official 3-person EKD Connect swoosh on the app, window, and NSIS installer icons (replaces the mistaken teal/gold mark).
- Keep local camera preview available when media connection fails; show device permission errors separately.
- Make chat URLs clickable and label quoted messages as replies to make thread context clearer.

## v0.1.9

- Breakout rooms parity with web: More → Breakout rooms panel, host assign/open/close/broadcast, guest join/return, LiveKit room switch via `/room-token`.

## v0.1.8
- Harden LiveKit connect: ignore device errors, retry with fresh `/room-token` JWT, clearer SFU/WebRTC status.
- Room UX parity: Participants, Chat (emoji + nested replies), Share, Host tools, More/Meeting info toolbar.

## v0.1.7

- Room Participants/Chat side panel stays visible (overflow/z-index); narrow windows reserve a bottom panel strip like web.

## v0.1.6

- App and NSIS installer icons use the teal/gold EKD mark (replaces the legacy 3-person swoosh from 0.1.3–0.1.5).

## v0.1.3

- Windows NSIS installer and app icons use the EKD Connect logo (no generic NSIS icon).
- New Meeting dialog: Generate Automatically vs Personal Meeting ID (signed-in).
- Lobby/waiting room defaults off for new instant meetings.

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

Use the installers from GitHub Releases. Windows may show SmartScreen **More info → Run anyway** until Authenticode signing is enabled. After install, the taskbar/Start Menu icon should show the EKD Connect mark.

## Updates

In-app updater uses the Tauri minisign feed (`latest.json`). See `docs/signing.md`.


