import { useEffect, useState, type ReactNode } from "react";
import { openUrl } from "@tauri-apps/plugin-opener";
import type { Screen } from "./navigation";
import {
  api,
  apiBase,
  ApiError,
  getAccessToken,
  parseMeetingId,
  parsePasscodeFromLink,
  setAccessToken,
  type JoinContext,
  type Meeting,
} from "./api";
import {
  getLocale,
  initLocale,
  LOCALE_LABELS,
  LOCALES,
  setLocale,
  subscribeLocale,
  t,
  type Locale,
} from "./i18n";
import { formatBytes, describeLastCheck, formatCheckTime } from "./services/updateState";
import { useUpdater } from "./services/updater";
import { APP_VERSION } from "./version";
import { joinErrorMessage } from "./joinErrors";

const NAV: Screen[] = ["home", "join", "schedule", "settings"];

const NAV_KEYS: Record<(typeof NAV)[number], "nav.home" | "nav.join" | "nav.schedule" | "nav.settings"> = {
  home: "nav.home",
  join: "nav.join",
  schedule: "nav.schedule",
  settings: "nav.settings",
};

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
      className={`inline-flex items-center justify-center rounded-[10px] px-4 py-2.5 font-semibold transition hover:-translate-y-px disabled:opacity-60 ${styles} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section
      className={`grid max-w-xl gap-3 rounded-[10px] border border-ekd-brown/10 bg-white/70 p-6 ${className}`}
    >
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

function BrandMark({ size = 44 }: { size?: number }) {
  return (
    <img
      src="/ekd-connect.png"
      alt=""
      width={size}
      height={size}
      className="shrink-0 rounded-md bg-white/95 object-contain p-0.5"
      style={{ width: size, height: size }}
    />
  );
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [muted, setMuted] = useState(true);
  const [cameraOff, setCameraOff] = useState(true);
  const [hand, setHand] = useState(false);
  const [recording, setRecording] = useState(false);
  const [join, setJoin] = useState<JoinContext | null>(null);
  const [meetingInput, setMeetingInput] = useState("");
  const [passcode, setPasscode] = useState("");
  const [displayName, setDisplayName] = useState("Guest");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [signedIn, setSignedIn] = useState(!!getAccessToken());
  const [locale, setLocaleState] = useState<Locale>("en");
  const updater = useUpdater();
  const go = (next: Screen) => {
    setError("");
    setScreen(next);
  };
  const immersive = screen === "room";
  const updateStatus = describeLastCheck(updater.lastCheck, updater.phase);
  const localeTag = locale === "zh" ? "zh-CN" : locale;

  useEffect(() => {
    initLocale();
    setLocaleState(getLocale());
    document.documentElement.lang = getLocale() === "zh" ? "zh-CN" : getLocale();
    document.documentElement.dir = getLocale() === "ar" ? "rtl" : "ltr";
    return subscribeLocale((next) => {
      setLocaleState(next);
    });
  }, []);

  useEffect(() => {
    void api
      .listMeetings()
      .then((r) => setMeetings(r.items.filter((m) => m.status !== "ended").slice(0, 8)))
      .catch(() => setMeetings([]));
  }, [screen, signedIn]);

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

  async function googleSignIn() {
    setError("");
    try {
      await openUrl(`${apiBase()}/auth/google`);
    } catch {
      setError("Could not open the browser for Google sign-in.");
    }
  }

  async function signOut() {
    try {
      await api.deleteSession();
    } catch {
      /* ignore */
    }
    setAccessToken(null);
    setSignedIn(false);
  }

  async function newMeeting() {
    setBusy(true);
    setError("");
    try {
      // Unsigned hosts cannot admit (API requires session) — skip lobby.
      const mt = await api.createMeeting("Instant meeting", signedIn);
      setJoin({ meetingId: mt.id, displayName: "Host", participantId: "" });
      setDisplayName("Host");
      go("prejoin");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not create meeting. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function doJoin() {
    setBusy(true);
    setError("");
    try {
      const meetingId = join?.meetingId || parseMeetingId(meetingInput);
      if (!meetingId) {
        setError("Enter a meeting link or ID.");
        return;
      }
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
      setError(joinErrorMessage(e));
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
      {updater.noticeVisible ? (
        <aside
          className={`update-card ${updater.phase === "error" ? "update-card--error" : ""}`}
          role="status"
          aria-live="polite"
        >
          <div className="update-card__head">
            <span className="update-card__badge" aria-hidden="true">
              ↑
            </span>
            <h2 className="update-card__title">
              {updater.phase === "downloading"
                ? t("update.downloadingTitle")
                : updater.phase === "ready"
                  ? t("update.readyTitle")
                  : updater.phase === "installing"
                    ? t("update.installingTitle")
                    : updater.phase === "error"
                      ? t("update.errorTitle")
                      : t("update.availableTitle", { version: updater.version })}
            </h2>
          </div>
          {updater.notes && updater.phase === "available" ? (
            <p className="update-card__notes">{updater.notes}</p>
          ) : null}
          {updater.phase === "downloading" ? (
            <>
              <progress
                className="update-card__progress"
                max={100}
                value={updater.progress.percent ?? undefined}
              />
              <p className="update-card__text">
                {updater.progress.percent != null
                  ? `${updater.progress.percent}%`
                  : formatBytes(updater.progress.downloaded)}
              </p>
            </>
          ) : null}
          {updater.phase === "ready" ? (
            <p className="update-card__text">{t("update.readyBody")}</p>
          ) : null}
          {updater.phase === "error" && updater.errorDetail ? (
            <p className="update-card__text">{updater.errorDetail}</p>
          ) : null}
          <div className="update-card__actions">
            {updater.phase === "available" ? (
              <>
                <Btn variant="ghost" className="!text-ekd-charcoal" onClick={() => updater.dismiss()}>
                  {t("update.later")}
                </Btn>
                <Btn variant="primary" onClick={() => void updater.downloadUpdate()}>
                  {t("update.updateNow")}
                </Btn>
              </>
            ) : null}
            {updater.phase === "ready" ? (
              <Btn variant="primary" onClick={() => void updater.restartApp()}>
                {t("update.restart")}
              </Btn>
            ) : null}
            {updater.phase === "error" ? (
              <>
                <Btn variant="ghost" className="!text-ekd-charcoal" onClick={() => updater.dismiss()}>
                  {t("update.later")}
                </Btn>
                <Btn variant="primary" onClick={() => void updater.retry()}>
                  {t("update.retry")}
                </Btn>
              </>
            ) : null}
          </div>
        </aside>
      ) : null}
      {!immersive ? (
        <header className="sticky top-0 z-10 border-b border-white/10 bg-ekd-navy text-[#f0f3fa] shadow-[0_8px_32px_-12px_rgba(15,31,61,0.85)]">
          <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 px-5 py-3.5">
            <button
              type="button"
              className="flex min-w-0 items-center gap-3 bg-transparent text-left text-inherit"
              onClick={() => go("home")}
            >
              <BrandMark />
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="font-display text-[1.25rem] font-semibold tracking-tight text-white">
                  {t("brand.product")}
                </span>
                <span className="hidden truncate text-[0.75rem] text-white/65 sm:block">
                  {t("brand.tagline")}
                </span>
              </span>
            </button>
            <nav className="flex flex-wrap items-center gap-0.5" aria-label="Primary">
              {NAV.map((id) => (
                <button
                  key={id}
                  type="button"
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold text-white/88 transition hover:bg-white/10 ${
                    screen === id ? "bg-white/14 text-white" : ""
                  }`}
                  aria-current={screen === id ? "page" : undefined}
                  onClick={() => go(id)}
                >
                  {t(NAV_KEYS[id])}
                </button>
              ))}
              <label className="ml-2 inline-flex items-center">
                <span className="sr-only">{t("settings.language")}</span>
                <select
                  className="min-h-9 rounded-md border border-white/25 bg-white/10 px-2 py-1.5 text-sm font-semibold text-white"
                  value={locale}
                  aria-label={t("settings.language")}
                  onChange={(e) => setLocale(e.target.value as Locale)}
                >
                  {LOCALES.map((code) => (
                    <option key={code} value={code} className="bg-ekd-navy text-white">
                      {LOCALE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </label>
              {signedIn ? (
                <Btn
                  variant="ghost"
                  className="ml-2 !px-3 !py-1.5 text-sm"
                  onClick={() => void signOut()}
                >
                  {t("nav.signOut")}
                </Btn>
              ) : (
                <Btn
                  variant="primary"
                  className="ml-2 !px-3 !py-1.5 text-sm"
                  onClick={() => go("auth")}
                >
                  {t("nav.signIn")}
                </Btn>
              )}
            </nav>
          </div>
        </header>
      ) : null}

      {immersive ? (
        <div className="grid min-h-screen grid-rows-[auto_1fr_auto] bg-room-bg text-ekd-ivory">
          <div className="flex flex-wrap items-center gap-3 border-b border-ekd-ivory/10 bg-room-surface px-5 py-3">
            <BrandMark size={32} />
            <strong>EKD Connect</strong>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-room-elevated px-2.5 py-1 text-sm">
              <span className="size-2 rounded-full bg-ekd-light-gold" aria-hidden />
              Connection: Good
            </span>
            {recording ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-room-elevated px-2.5 py-1 text-sm"
                role="status"
              >
                <span className="size-2 rounded-full bg-ekd-maroon" aria-hidden />
                Recording on this device
              </span>
            ) : null}
            <span className="ml-auto opacity-75">{join?.meetingId ?? "Meeting"}</span>
          </div>
          <div className="grid place-items-center p-6">
            <div className="grid aspect-video w-full max-w-[720px] place-items-center rounded-[10px] border-2 border-ekd-gold bg-room-elevated p-6 text-center">
              <div>
                <div className="font-display text-2xl">Active speaker</div>
                <p className="opacity-80">
                  {join?.mediaMode === "live"
                    ? "You’re in the meeting. Video and audio connect when media is available."
                    : "You’re in the meeting. Media connects when the host’s room is ready."}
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
          {error && screen !== "home" && screen !== "auth" ? (
            <p className="mb-4 text-sm text-ekd-maroon" role="alert">
              {error}
            </p>
          ) : null}

          {screen === "home" ? (
            <>
              <section
                className="mb-10 grid items-center gap-10 rounded-[14px] bg-ekd-navy px-8 py-12 text-white lg:grid-cols-2"
                aria-labelledby="home-brand"
              >
                <div className="max-w-xl">
                  <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-ekd-light-gold">
                    Where everyone has a place
                  </p>
                  <h1
                    id="home-brand"
                    className="font-display mb-5 text-[clamp(2.6rem,5vw,3.8rem)] leading-[0.92] tracking-tight"
                  >
                    <span className="text-ekd-gold">EKD</span> Connect
                  </h1>
                  <p className="mb-8 max-w-lg text-lg leading-relaxed text-white/78">
                    Guests join without an account. Hosts control lobby, stage, and recording
                    notices — same meeting on desktop, web, or phone.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    <Btn variant="primary" disabled={busy} onClick={() => void newMeeting()}>
                      {busy ? t("home.creating") : t("home.newMeeting")}
                    </Btn>
                    <Btn variant="ghost" onClick={() => go("join")}>
                      {t("home.join")}
                    </Btn>
                    <Btn variant="ghost" onClick={() => go("schedule")}>
                      {t("nav.schedule")}
                    </Btn>
                    {signedIn ? (
                      <Btn variant="ghost" onClick={() => void signOut()}>
                        {t("nav.signOut")}
                      </Btn>
                    ) : (
                      <Btn variant="ghost" onClick={() => go("auth")}>
                        {t("nav.signIn")}
                      </Btn>
                    )}
                  </div>
                  {error ? (
                    <p className="mt-4 text-sm text-ekd-light-gold" role="alert">
                      {error}
                    </p>
                  ) : null}
                </div>
                <div className="relative hidden min-h-[220px] items-center justify-center lg:flex">
                  <div
                    className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle,rgba(200,160,97,0.28),transparent_68%)] blur-2xl"
                    aria-hidden
                  />
                  <img
                    src="/ekd-connect.png"
                    alt="EKD Connect"
                    width={360}
                    height={360}
                    className="relative z-[1] h-auto w-[min(100%,360px)] drop-shadow-[0_28px_70px_rgba(0,0,0,0.5)]"
                  />
                </div>
              </section>

              <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,0.9fr)]">
                <section className="rounded-[10px] border border-ekd-brown/10 bg-white/70 p-6">
                  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <h2 className="font-display m-0 text-[1.45rem] text-ekd-brown">
                        Upcoming meetings
                      </h2>
                      <p className="m-0 mt-1 text-sm text-ekd-charcoal/65">
                        Open a room or schedule the next gathering.
                      </p>
                    </div>
                    <Btn className="text-sm" onClick={() => go("schedule")}>
                      Schedule
                    </Btn>
                  </div>
                  {meetings.length === 0 ? (
                    <p className="m-0 text-ekd-charcoal/65">
                      No meetings listed yet. Start one from the hero above.
                    </p>
                  ) : (
                    <ul className="m-0 grid list-none gap-0 p-0">
                      {meetings.map((m) => (
                        <li
                          key={m.id}
                          className="flex items-center justify-between gap-4 border-b border-ekd-brown/8 py-3 last:border-0"
                        >
                          <div className="min-w-0">
                            <strong className="block truncate">{m.title}</strong>
                            <div className="text-sm text-ekd-charcoal/65">
                              {m.status} · {m.id}
                            </div>
                          </div>
                          <Btn
                            className="shrink-0 text-sm"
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
                  )}
                </section>

                <aside className="grid gap-4">
                  <button
                    type="button"
                    className="rounded-[10px] border border-ekd-brown/10 bg-white/70 p-5 text-left transition hover:border-ekd-gold/40"
                    onClick={() => go("join")}
                  >
                    <h3 className="font-display m-0 text-lg text-ekd-brown">Join by link</h3>
                    <p className="m-0 mt-2 text-sm text-ekd-charcoal/65">
                      Paste a meeting link or ID — no account required for guests.
                    </p>
                  </button>
                  <button
                    type="button"
                    className="rounded-[10px] border border-ekd-brown/10 bg-white/70 p-5 text-left transition hover:border-ekd-gold/40"
                    onClick={() => go("settings")}
                  >
                    <h3 className="font-display m-0 text-lg text-ekd-brown">Preferences</h3>
                    <p className="m-0 mt-2 text-sm text-ekd-charcoal/65">
                      Audio preferences and account settings for your sessions.
                    </p>
                  </button>
                </aside>
              </div>
            </>
          ) : null}

          {screen === "auth" ? (
            <Panel className="mx-auto mt-4 max-w-[420px]">
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">{t("auth.title")}</h1>
              <p className="m-0 text-ekd-charcoal/65">{t("auth.lead")}</p>
              <Btn className="w-full" onClick={() => void googleSignIn()}>
                {t("auth.google")}
              </Btn>
              <p className="m-0 text-center text-xs text-ekd-charcoal/55">or email</p>
              <Field id="email" label={t("auth.email")}>
                <input
                  id="email"
                  className={inputClass}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Field id="password" label={t("auth.password")}>
                <input
                  id="password"
                  className={inputClass}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
              <Field id="display" label={t("auth.displayName")}>
                <input
                  id="display"
                  className={inputClass}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Field>
              {error ? (
                <p className="m-0 text-sm text-ekd-maroon" role="alert">
                  {error}
                </p>
              ) : null}
              <Btn
                variant="primary"
                className="w-full"
                disabled={busy || !email || !password}
                onClick={() => void signIn()}
              >
                {busy ? t("auth.submitting") : t("auth.submit")}
              </Btn>
              <Btn className="w-full" onClick={() => go("join")}>
                {t("home.join")}
              </Btn>
            </Panel>
          ) : null}

          {screen === "join" ? (
            <div className="grid items-start gap-10 lg:grid-cols-2">
              <div>
                <h1 className="font-display m-0 text-[clamp(2rem,4vw,2.75rem)] text-ekd-brown">
                  {t("join.title")}
                </h1>
                <p className="m-0 mt-3 max-w-md text-lg text-ekd-charcoal/65">
                  Paste a meeting link or ID. Guests do not need an account.
                </p>
              </div>
              <Panel className="max-w-none">
                <Field id="link" label={t("join.meeting")}>
                  <input
                    id="link"
                    className={inputClass}
                    value={meetingInput}
                    onChange={(e) => setMeetingInput(e.target.value)}
                    placeholder="https://connect.ekddigital.com/… or meeting ID"
                  />
                </Field>
                <Field id="pass" label={t("join.passcode")}>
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
                    disabled={!meetingInput.trim()}
                    onClick={() => {
                      const meetingId = parseMeetingId(meetingInput);
                      if (!meetingId) {
                        setError(t("join.needMeeting"));
                        return;
                      }
                      const pwd = passcode || parsePasscodeFromLink(meetingInput) || undefined;
                      if (!passcode && pwd) setPasscode(pwd);
                      setJoin({
                        meetingId,
                        displayName: "Guest",
                        participantId: "",
                        passcode: pwd,
                      });
                      go("prejoin");
                    }}
                  >
                    {t("join.continue")}
                  </Btn>
                  <Btn onClick={() => go("home")}>Cancel</Btn>
                </div>
              </Panel>
            </div>
          ) : null}

          {screen === "schedule" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Schedule</h1>
              <p className="m-0 text-ekd-charcoal/65">
                {signedIn
                  ? "Set a title and start time. Saving creates a meeting you can share."
                  : "Sign in to save a scheduled meeting."}
              </p>
              <Field id="title" label="Title">
                <input id="title" className={inputClass} defaultValue="Team meeting" />
              </Field>
              <Field id="when" label="Start (local)">
                <input id="when" className={inputClass} type="datetime-local" />
              </Field>
              <div className="flex flex-wrap gap-3">
                <Btn
                  variant="primary"
                  onClick={() => {
                    if (!signedIn) {
                      go("auth");
                      return;
                    }
                    go("home");
                  }}
                >
                  {signedIn ? "Save draft (stub)" : "Sign in to schedule"}
                </Btn>
                <Btn onClick={() => go("home")}>Cancel</Btn>
              </div>
            </Panel>
          ) : null}

          {screen === "prejoin" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Pre-join check</h1>
              <p className="m-0 text-sm text-ekd-charcoal/65">
                Meeting: {join?.meetingId || parseMeetingId(meetingInput) || "—"}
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
              <Field id="prejoin-pass" label={t("join.passcode")}>
                <input
                  id="prejoin-pass"
                  className={inputClass}
                  type="password"
                  autoComplete="off"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="From the invitation link or host"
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
              {error ? <p className="m-0 text-sm text-ekd-maroon" role="alert">{error}</p> : null}
              <div className="flex flex-wrap gap-3">
                <Btn variant="primary" disabled={busy} onClick={() => void doJoin()}>
                  {busy ? "Joining…" : "Join"}
                </Btn>
                <Btn onClick={() => go("join")}>Back</Btn>
              </div>
            </Panel>
          ) : null}

          {screen === "lobby" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Lobby</h1>
              <p className="m-0 text-ekd-charcoal/65">
                Waiting room — the host will let you in. Waiting: {waiting}
              </p>
              <Btn variant="primary" disabled={busy} onClick={() => void admitDev()}>
                {busy ? "Admitting…" : "Admit all"}
              </Btn>
            </Panel>
          ) : null}

          {screen === "after" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Meeting ended</h1>
              <p className="m-0 text-ekd-charcoal/65">
                Thanks for joining. Local recordings stay on this device.
              </p>
              <Btn variant="primary" onClick={() => go("home")}>
                Back to home
              </Btn>
            </Panel>
          ) : null}

          {screen === "settings" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">{t("settings.title")}</h1>
              <div className="grid gap-2 rounded-[10px] border border-ekd-brown/10 p-4">
                <p className="m-0 text-sm font-semibold">{t("settings.language")}</p>
                <p className="m-0 text-sm text-ekd-charcoal/65">{t("settings.languageHint")}</p>
                <select
                  className={inputClass}
                  value={locale}
                  aria-label={t("settings.language")}
                  onChange={(e) => setLocale(e.target.value as Locale)}
                >
                  {LOCALES.map((code) => (
                    <option key={code} value={code}>
                      {LOCALE_LABELS[code]}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center gap-2">
                <input type="checkbox" defaultChecked />
                Prefer original sound (less processing)
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" />
                Desktop notifications
              </label>
              <div className="grid gap-2 rounded-[10px] border border-ekd-brown/10 p-4">
                <p className="m-0 text-sm font-semibold">{t("update.settingsTitle")}</p>
                <p className="m-0 text-sm text-ekd-charcoal/65">
                  {t("update.currentVersion", { version: APP_VERSION })}
                </p>
                <p className="m-0 text-sm text-ekd-charcoal/65">
                  {t(updateStatus.key as Parameters<typeof t>[0], updateStatus.params)}
                  {updater.lastCheck
                    ? ` · ${formatCheckTime(updater.lastCheck.at, localeTag)}`
                    : ""}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Btn
                    variant="secondary"
                    disabled={updater.phase === "checking" || updater.phase === "downloading"}
                    onClick={() => void updater.checkNow(true)}
                  >
                    {updater.phase === "checking" ? t("update.checking") : t("update.checkNow")}
                  </Btn>
                  {updater.phase === "available" ? (
                    <Btn
                      variant="primary"
                      onClick={() => {
                        updater.reopen();
                        void updater.downloadUpdate();
                      }}
                    >
                      {t("update.updateNow")}
                    </Btn>
                  ) : null}
                  {updater.phase === "ready" ? (
                    <Btn
                      variant="primary"
                      onClick={() => {
                        updater.reopen();
                        void updater.restartApp();
                      }}
                    >
                      {t("update.restart")}
                    </Btn>
                  ) : null}
                </div>
              </div>
              <p className="m-0 text-sm text-ekd-charcoal/55">
                API: {apiBase()}
              </p>
              <Btn onClick={() => go("home")}>Done</Btn>
            </Panel>
          ) : null}
        </main>
      )}
    </div>
  );
}
