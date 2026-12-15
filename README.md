# EKD Connect — Desktop

Desktop app for [EKD Connect](https://connect.ekddigital.com) — same meetings as web and mobile.

## Screenshots

![Home](docs/screenshots/desktop-home.png)

| Screen | Path |
| --- | --- |
| Home | `docs/screenshots/desktop-home.png` |
| Join | `docs/screenshots/desktop-join.png` |

## Run

Start the Connect server from `connect-web` (UI + `/v1` on `:8080`), then:

```bash
npm install
npm run dev          # UI only
npm run tauri dev    # Full desktop shell
```

Optional: `VITE_EKD_API_BASE=http://127.0.0.1:8080/v1`  
Production API base: `https://connect.ekddigital.com/v1`

## Identity

`ekdekdekd/connect-desktop` · always `gsu ekdekdekd` before commit/push.
