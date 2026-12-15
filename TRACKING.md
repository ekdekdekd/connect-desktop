# EKD Connect — tracking

**Parent:** `d:\coding_env\web\ekd-connect`

| Repo | URL | Stack |
| --- | --- | --- |
| Web+API | https://github.com/fomfun00/ekd-connect-web | **SvelteKit + Tailwind + Go** (Next.js forbidden) |
| Desktop | https://github.com/fomfun00/ekd-connect-desktop | Tauri 2 + React + Tailwind |
| Mobile | https://github.com/fomfun00/ekd-connect-mobile | Flutter |

## Done

- Three private repos under fomfun00
- SvelteKit IA screens + Go API (`/healthz`, sessions, meetings, join, lobby, room-token)
- Real in-memory session bearers (not `stub-token`); LiveKit JWT when `LIVEKIT_*` set else placeholder
- Join → prejoin → lobby → room wired on web, desktop, mobile against Go API
- OpenAPI 3.1 + TS/Dart clients (MTG-370 draft); ADR 0001 + MSC-033/035 proof stubs

## Next

- Q1–Q20 / MTG-270–273 decisions
- MTG-080 load proof when LiveKit credentials + SFU available
- MSC-033 / MSC-035 device proofs; attach `livekit-client` / `livekit_client`
- Durable auth (hashing, store), CI OpenAPI codegen
