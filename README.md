# EKD Connect — Desktop

Tauri 2 + Vite React + **Tailwind 4** desktop client (PRD §12.3).

## Run

Start the Go API from `ekd-connect-web` on `:8080`, then:

```bash
npm install
npm run dev          # UI only (talks to API)
npm run tauri dev    # Full shell
```

Optional: `VITE_EKD_API_BASE=http://127.0.0.1:8080/v1`

Join → pre-join → lobby → room is wired to the API. MSC-033 media checks need LiveKit credentials — see `ekd-connect-web/docs/proofs/msc-033-tauri.md`.

## Identity

`fomfun00/ekd-connect-desktop` · always `gsu fomfun00`.
