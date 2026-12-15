import { useEffect, useState, type ReactNode } from "react";
import type { Screen } from "./navigation";
import { SCREEN_LABELS } from "./navigation";
import {
  api,
  ApiError,
  getAccessToken,
  parseMeetingId,
  setAccessToken,
  type JoinContext,
  type Meeting,
} from "./api";

const NAV: Screen[] = ["home", "join", "schedule", "auth", "settings"];

function Btn({
  children,
  onClick,
  variant = "secondary",
  className = "",
  ...rest
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles =
    variant === "primary"
      ? "bg-ekd-gold text-ekd-charcoal hover:bg-ekd-light-gold"
      : variant === "danger"
        ? "bg-ekd-maroon text-ekd-ivory border border-ekd-ivory/55"
        : variant === "ghost"
          ? "border border-ekd-ivory/25 text-ekd-ivory"
          : "border border-ekd-navy/35 text-ekd-navy";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-[10px] px-4 py-2.5 font-semibold transition hover:-translate-y-px ${styles} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

function Panel({ children }: { children: ReactNode }) {
  return (
    <section className="grid max-w-xl gap-3 rounded-[10px] border border-ekd-brown/10 bg-white/70 p-6">
      {children}
    </section>
  );
}

function Field({
  id,
  label,
  children,
}: {
  id: string;
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-1 text-sm font-semibold" htmlFor={id}>
      {label}
      {children}
    </label>
  );
}

const inputClass =
  "rounded-md border border-ekd-brown/20 bg-white px-3 py-2.5 font-normal";

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [muted, setMuted] = useState(true);
  const [cameraOff, setCameraOff] = useState(true);
  const [hand, setHand] = useState(false);
  const [recording, setRecording] = useState(false);
  const [join, setJoin] = useState<JoinContext | null>(null);
  const [meetingInput, setMeetingInput] = useState("mtg_demo");
  const [passcode, setPasscode] = useState("");
  const [displayName, setDisplayName] = useState("Guest");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [signedIn, setSignedIn] = useState(!!getAccessToken());
  const go = (next: Screen) => {
    setError("");
    setScreen(next);
  };
  const immersive = screen === "room";

  useEffect(() => {
    void api
      .listMeetings()
      .then((r) => setMeetings(r.items))
      .catch(() => setMeetings([]));
  }, [screen]);

  useEffect(() => {
    if (screen !== "lobby" || !join?.meetingId || !join.participantId) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const st = await api.lobbyStatus(join.meetingId, join.participantId);
        if (cancelled) return;
        setWaiting(st.waiting_count);
        if (st.state === "admitted") {
          setJoin({
            ...join,
            state: "admitted",
            roomToken: st.room_token,
            mediaUrl: st.media?.url,
            mediaMode: st.media?.mode,
          });
          go("room");
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof ApiError ? e.message : "Lobby poll failed");
        }
      }
    };
    void tick();
    const id = setInterval(() => void tick(), 2000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [screen, join?.meetingId, join?.participantId]);

  async function signIn() {
    setBusy(true);
    setError("");
    try {
      const res = await api.createSession(email, password, displayName || undefined);
      setAccessToken(res.access_token);
      setSignedIn(true);
      go("home");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Sign-in failed");
    } finally {
      setBusy(false);
    }
  }

  async function newMeeting() {
    setBusy(true);
    setError("");
    try {
      const mt = await api.createMeeting("Instant meeting", true);
      setJoin({ meetingId: mt.id, displayName: "Host", participantId: "" });
      setDisplayName("Host");
      go("prejoin");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Create failed — is API on :8080?");
    } finally {
      setBusy(false);
    }
  }

  async function doJoin() {
    setBusy(true);
    setError("");
    try {
      const meetingId = join?.meetingId || parseMeetingId(meetingInput);
      const res = await api.joinMeeting(meetingId, displayName, passcode || undefined);
      const next: JoinContext = {
        meetingId,
        displayName,
        participantId: res.participant_id,
        passcode: passcode || undefined,
        roomToken: res.room_token,
        mediaUrl: res.media?.url,
        mediaMode: res.media?.mode,
        state: res.state,
      };
      setJoin(next);
      go(res.state === "admitted" ? "room" : "lobby");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Join failed — is API on :8080?");
    } finally {
      setBusy(false);
    }
  }

  async function admitDev() {
    if (!join?.meetingId) return;
    setBusy(true);
    setError("");
    try {
      await api.admitLobby(join.meetingId);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Admit failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={immersive ? undefined : "flex min-h-screen flex-col"}>
      {!immersive ? (
        <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-ekd-brown/10 bg-ekd-ivory/90 px-6 py-4 backdrop-blur">
          <button
            type="button"
            className="flex flex-col gap-0.5 bg-transparent text-left"
            onClick={() => go("home")}
          >
            <span className="font-display text-[1.35rem] font-semibold tracking-tight text-ekd-brown">
              EKD Connect
            </span>
            <span className="text-[0.78rem] text-ekd-charcoal/70">
              Where everyone has a place.
            </span>
          </button>
          <nav className="flex flex-wrap gap-2" aria-label="Primary">
            {NAV.map((id) => (
              <button
                key={id}
                type="button"
                className={`rounded-full px-3 py-1.5 text-ekd-navy ${
                  screen === id ? "bg-ekd-navy/10 font-semibold" : ""
                }`}
                aria-current={screen === id ? "page" : undefined}
                onClick={() => go(id)}
              >
                {SCREEN_LABELS[id]}
              </button>
            ))}
          </nav>
        </header>
      ) : null}

      {immersive ? (
        <div className="grid min-h-screen grid-rows-[auto_1fr_auto] bg-room-bg text-ekd-ivory">
          <div className="flex flex-wrap items-center gap-3 border-b border-ekd-ivory/10 bg-room-surface px-5 py-3">
            <strong>EKD Connect</strong>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-room-elevated px-2.5 py-1 text-sm">
              <span className="size-2 rounded-full bg-ekd-light-gold" aria-hidden />
              Connection: Good
            </span>
            <span className="rounded-full bg-room-elevated px-2.5 py-1 text-sm">
              LiveKit: {join?.mediaMode ?? "—"}
            </span>
            {recording ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-room-elevated px-2.5 py-1 text-sm"
                role="status"
              >
                <span className="size-2 rounded-full bg-ekd-maroon" aria-hidden />
                Recording on host device
              </span>
            ) : null}
            <span className="ml-auto opacity-75">Desktop · {join?.meetingId ?? "—"}</span>
          </div>
          <div className="grid place-items-center p-6">
            <div className="grid aspect-video w-full max-w-[720px] place-items-center rounded-[10px] border-2 border-ekd-gold bg-room-elevated p-6 text-center">
              <div>
                <div className="font-display text-2xl">Active speaker</div>
                <p className="opacity-80">
                  {join?.mediaMode === "live"
                    ? "LiveKit JWT ready — attach livekit-client (MSC-033 #2)."
                    : "Placeholder token until LIVEKIT_* is set on the API."}
                </p>
              </div>
            </div>
          </div>
          <div
            className="flex flex-wrap justify-center gap-2 border-t border-ekd-ivory/10 bg-room-surface px-5 py-4 pb-6"
            role="toolbar"
            aria-label="Meeting controls"
          >
            <Btn variant="ghost" aria-pressed={muted} onClick={() => setMuted((v) => !v)}>
              {muted ? "Unmute" : "Mute"}
            </Btn>
            <Btn
              variant="ghost"
              aria-pressed={cameraOff}
              onClick={() => setCameraOff((v) => !v)}
            >
              {cameraOff ? "Camera on" : "Camera off"}
            </Btn>
            <Btn variant="ghost">Share</Btn>
            <Btn variant="ghost" aria-pressed={hand} onClick={() => setHand((v) => !v)}>
              {hand ? "Lower hand" : "Raise hand"}
            </Btn>
            <Btn variant="ghost">Chat</Btn>
            <Btn variant="ghost">People</Btn>
            <Btn
              variant="ghost"
              aria-pressed={recording}
              onClick={() => setRecording((v) => !v)}
            >
              {recording ? "Stop recording" : "Record"}
            </Btn>
            <Btn
              variant="danger"
              onClick={() => {
                setJoin(null);
                go("after");
              }}
            >
              Leave
            </Btn>
          </div>
        </div>
      ) : (
        <main className="mx-auto w-full max-w-[1100px] flex-1 px-5 py-8 pb-12">
          {error ? (
            <p className="mb-4 text-sm text-ekd-maroon" role="alert">
              {error}
            </p>
          ) : null}

          {screen === "home" ? (
            <>
              <p className="mt-0 text-ekd-charcoal/65">Desktop client · Tauri 2 · Tailwind</p>
              <h1 className="font-display mb-3 text-[clamp(2.4rem,5vw,3.4rem)] leading-none tracking-tight text-ekd-brown">
                EKD Connect
              </h1>
              <p className="mb-8 max-w-xl text-lg text-ekd-charcoal/80">
                Where everyone has a place. Start instantly, join with a link, or schedule —
                same meeting from web, desktop, or phone.
              </p>
              <div className="mb-8 flex flex-wrap gap-3">
                <Btn variant="primary" disabled={busy} onClick={() => void newMeeting()}>
                  {busy ? "Creating…" : "New meeting"}
                </Btn>
                <Btn onClick={() => go("join")}>Join</Btn>
                <Btn onClick={() => go("schedule")}>Schedule</Btn>
                {signedIn ? (
                  <Btn
                    onClick={() => {
                      void api.deleteSession().catch(() => undefined);
                      setAccessToken(null);
                      setSignedIn(false);
                    }}
                  >
                    Sign out
                  </Btn>
                ) : (
                  <Btn onClick={() => go("auth")}>Sign in</Btn>
                )}
              </div>
              <div className="rounded-[10px] border border-ekd-brown/10 bg-white/70 p-6">
                <h2 className="font-display mb-3 text-[1.35rem] text-ekd-brown">Upcoming</h2>
                <ul className="m-0 grid list-none gap-3 p-0">
                  {(meetings.length
                    ? meetings
                    : [{ id: "mtg_demo", title: "Sunday leadership huddle", status: "demo" }]
                  ).map((m) => (
                    <li
                      key={m.id}
                      className="flex items-center justify-between gap-4 border-b border-ekd-brown/8 py-3 last:border-0"
                    >
                      <div>
                        <strong>{m.title}</strong>
                        <div className="text-ekd-charcoal/65">
                          {m.status} · {m.id}
                        </div>
                      </div>
                      <Btn
                        onClick={() => {
                          setJoin({
                            meetingId: m.id,
                            displayName: "Guest",
                            participantId: "",
                          });
                          go("prejoin");
                        }}
                      >
                        Open
                      </Btn>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : null}

          {screen === "auth" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Sign in</h1>
              <p className="m-0 text-ekd-charcoal/65">
                Guests join by link without an account (MTG-002). Dev sessions issue real bearer
                tokens.
              </p>
              <Field id="email" label="Email">
                <input
                  id="email"
                  className={inputClass}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field id="password" label="Password">
                <input
                  id="password"
                  className={inputClass}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              <Btn
                variant="primary"
                disabled={busy || !email || !password}
                onClick={() => void signIn()}
              >
                {busy ? "Signing in…" : "Sign in"}
              </Btn>
            </Panel>
          ) : null}

          {screen === "join" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Join a meeting</h1>
              <Field id="link" label="Meeting link or ID">
                <input
                  id="link"
                  className={inputClass}
                  value={meetingInput}
                  onChange={(e) => setMeetingInput(e.target.value)}
                />
              </Field>
              <Field id="pass" label="Passcode (optional)">
                <input
                  id="pass"
                  className={inputClass}
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                />
              </Field>
              <div className="flex flex-wrap gap-3">
                <Btn
                  variant="primary"
                  onClick={() => {
                    setJoin({
                      meetingId: parseMeetingId(meetingInput),
                      displayName: "Guest",
                      participantId: "",
                      passcode: passcode || undefined,
                    });
                    go("prejoin");
                  }}
                >
                  Continue to pre-join
                </Btn>
                <Btn onClick={() => go("home")}>Cancel</Btn>
              </div>
            </Panel>
          ) : null}

          {screen === "schedule" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Schedule</h1>
              <Field id="title" label="Title">
                <input id="title" className={inputClass} defaultValue="Team meeting" />
              </Field>
              <Field id="when" label="Start (local)">
                <input id="when" className={inputClass} type="datetime-local" />
              </Field>
              <div className="flex flex-wrap gap-3">
                <Btn variant="primary" onClick={() => go("home")}>
                  Save draft (stub)
                </Btn>
                <Btn onClick={() => go("home")}>Cancel</Btn>
              </div>
            </Panel>
          ) : null}

          {screen === "prejoin" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Pre-join check</h1>
              <p className="m-0 text-sm text-ekd-charcoal/65">
                Meeting: {join?.meetingId ?? parseMeetingId(meetingInput)}
              </p>
              <div className="grid aspect-video place-items-center rounded-[10px] bg-room-elevated text-ekd-ivory">
                Camera preview (stub)
              </div>
              <Field id="name" label="Display name">
                <input
                  id="name"
                  className={inputClass}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Field>
              <div>
                <span id="lvl" className="text-sm font-semibold">
                  Mic level
                </span>
                <div
                  className="mt-1 h-1.5 overflow-hidden rounded-full bg-ekd-brown/10"
                  role="meter"
                  aria-labelledby="lvl"
                  aria-valuenow={42}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <span className="block h-full w-[42%] bg-ekd-navy" />
                </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Btn variant="primary" disabled={busy} onClick={() => void doJoin()}>
                  {busy ? "Joining…" : "Join"}
                </Btn>
                <Btn onClick={() => go("home")}>Back</Btn>
              </div>
            </Panel>
          ) : null}

          {screen === "lobby" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Lobby</h1>
              <p className="m-0 text-ekd-charcoal/65">
                Waiting room default for guests (MTG-014). Waiting: {waiting}
              </p>
              <Btn variant="primary" disabled={busy} onClick={() => void admitDev()}>
                {busy ? "Admitting…" : "Admit all (host / dev)"}
              </Btn>
            </Panel>
          ) : null}

          {screen === "after" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Meeting ended</h1>
              <p className="m-0 text-ekd-charcoal/65">
                Local recordings stay on the host device in R1.
              </p>
              <Btn variant="primary" onClick={() => go("home")}>
                Back to home
              </Btn>
            </Panel>
          ) : null}

          {screen === "settings" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Settings</h1>
              <label className="flex items-center gap-2">
                <input type="checkbox" defaultChecked />
                Prefer original sound for music / worship
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" />
                Desktop notifications (MTG-327)
              </label>
              <p className="m-0 text-sm text-ekd-charcoal/65">
                MSC-033 proof checklist lives in ekd-connect-web/docs/proofs/msc-033-tauri.md
              </p>
              <Btn onClick={() => go("home")}>Done</Btn>
            </Panel>
          ) : null}
        </main>
      )}
    </div>
  );
}
