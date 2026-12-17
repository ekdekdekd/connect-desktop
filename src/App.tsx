import { useEffect, useState, type ReactNode } from "react";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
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
import { parseAuthDeepLink } from "./authDeepLink";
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
import { RoomView } from "./room/RoomView";
import {
  getRememberedDisplayName,
  normalizeDisplayName,
  rememberDisplayName,
} from "./displayName";

const NAV = ["home", "join", "schedule", "settings"] as const satisfies readonly Screen[];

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
  const [join, setJoin] = useState<JoinContext | null>(null);
  const [meetingInput, setMeetingInput] = useState("");
  const [passcode, setPasscode] = useState("");
  const [signedIn, setSignedIn] = useState(!!getAccessToken());
  const [displayName, setDisplayName] = useState(() =>
    getAccessToken() ? "" : getRememberedDisplayName(),
  );
  const [accountName, setAccountName] = useState("");
  const [profileNameLoading, setProfileNameLoading] = useState(!!getAccessToken());
  const [profileNameError, setProfileNameError] = useState("");
  const [authDisplayName, setAuthDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [isHost, setIsHost] = useState(false);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [locale, setLocaleState] = useState<Locale>("en");
  const [showStartDialog, setShowStartDialog] = useState(false);
  const [meetingIdMode, setMeetingIdMode] = useState<"generate" | "pmi">("generate");
  const [pmiDisplay, setPmiDisplay] = useState("");
  const [scheduleIdMode, setScheduleIdMode] = useState<"generate" | "pmi">("generate");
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
    const applyAuthUrls = (urls: string[]) => {
      for (const raw of urls) {
        const token = parseAuthDeepLink(raw);
        if (!token) continue;
        setAccessToken(token);
        setDisplayName("");
        setProfileNameLoading(true);
        setSignedIn(true);
        setError("");
        go("home");
        return;
      }
    };
    let unlisten: (() => void) | undefined;
    void (async () => {
      try {
        const start = await getCurrent();
        if (start?.length) applyAuthUrls(start);
      } catch {
        /* deep-link plugin unavailable in plain browser preview */
      }
      try {
        unlisten = await onOpenUrl((urls) => applyAuthUrls(urls));
      } catch {
        /* ignore */
      }
    })();
    return () => {
      unlisten?.();
    };
  }, []);

  useEffect(() => {
    if (!signedIn || !getAccessToken()) {
      setAccountName("");
      setProfileNameError("");
      setProfileNameLoading(false);
      setDisplayName(getRememberedDisplayName());
      return;
    }

    let active = true;
    setProfileNameLoading(true);
    setProfileNameError("");
    void api
      .getSession()
      .then(({ user }) => {
        if (!active) return;
        const name = normalizeDisplayName(user.display_name, "");
        setAccountName(name);
        setDisplayName((current) =>
          current.trim() ? current : name || getRememberedDisplayName(),
        );
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setProfileNameError(
          cause instanceof ApiError
            ? `Could not load your account name: ${cause.message}`
            : "Could not load your account name. Review the display name before joining.",
        );
        setDisplayName((current) =>
          current.trim() ? current : getRememberedDisplayName(),
        );
      })
      .finally(() => {
        if (active) setProfileNameLoading(false);
      });

    return () => {
      active = false;
    };
  }, [signedIn]);

  useEffect(() => {
    if (!signedIn || !getAccessToken()) {
      setMeetings([]);
      setPmiDisplay("");
      return;
    }
    void api
      .listMeetings()
      .then((r) => setMeetings(r.items.filter((m) => m.status !== "ended").slice(0, 8)))
      .catch(() => setMeetings([]));
    void api
      .getPersonalRoom()
      .then((room) => setPmiDisplay(room.meeting_id_display || room.meeting.id))
      .catch(() => setPmiDisplay(""));
  }, [screen, signedIn]);

  const defaultMeetingName = normalizeDisplayName(
    displayName,
    accountName || getRememberedDisplayName(),
  );

  useEffect(() => {
    if (screen !== "lobby" || !join?.meetingId || !join.participantId) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const st = await api.lobbyStatus(join.meetingId, join.participantId);
        if (cancelled) return;
        const host = Boolean(st.is_host ?? join.isHost);
        setIsHost(host);
        setWaiting(host ? st.waiting_count : 0);
        if (st.state === "admitted") {
          setJoin({
            ...join,
            state: "admitted",
            isHost: host,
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
      const res = await api.createSession(email, password, authDisplayName || undefined);
      setAccessToken(res.access_token);
      setAccountName(normalizeDisplayName(res.user.display_name, ""));
      setDisplayName(
        normalizeDisplayName(
          res.user.display_name,
          authDisplayName || getRememberedDisplayName(),
        ),
      );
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
      // client=desktop → API cookie → web callback redirects to ekd-connect://
      await openUrl(`${apiBase()}/auth/google?client=desktop`);
    } catch {
      setError(t("auth.googleOpenFailed"));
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

  function openNewMeeting() {
    setError("");
    if (!signedIn) {
      void createInstantMeeting("generate");
      return;
    }
    setMeetingIdMode("generate");
    setShowStartDialog(true);
  }

  function confirmStartMeeting() {
    if (!signedIn) {
      setError(t("home.needSignInForChoice"));
      return;
    }
    if (!showStartDialog) {
      setError(t("home.needMeetingIdChoice"));
      setShowStartDialog(true);
      return;
    }
    void createInstantMeeting(meetingIdMode);
  }

  async function createInstantMeeting(mode: "generate" | "pmi") {
    if (signedIn && !showStartDialog) {
      setError(t("home.needMeetingIdChoice"));
      setShowStartDialog(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      // Lobby/waiting room defaults off; hosts can enable it in-room.
      const mt = await api.createMeeting("Instant meeting", false, undefined, {
        meetingIdMode: mode,
      });
      setJoin({ meetingId: mt.id, displayName: defaultMeetingName, participantId: "" });
      setShowStartDialog(false);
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
      const participantName = normalizeDisplayName(displayName, defaultMeetingName);
      const res = await api.joinMeeting(meetingId, participantName, passcode || undefined);
      if (!signedIn) rememberDisplayName(participantName);
      setDisplayName(participantName);
      const next: JoinContext = {
        meetingId,
        displayName: participantName,
        participantId: res.participant_id,
        passcode: passcode || undefined,
        roomToken: res.room_token,
        mediaUrl: res.media?.url,
        mediaMode: res.media?.mode,
        state: res.state,
        isHost: Boolean(res.is_host),
      };
      setJoin(next);
      setIsHost(Boolean(res.is_host));
      go(res.state === "admitted" ? "room" : "lobby");
    } catch (e) {
      setError(joinErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function admitWaiting() {
    if (!join?.meetingId || !isHost) return;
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

      {immersive && join ? (
        <RoomView
          join={join}
          onLeave={() => {
            setJoin(null);
            go("after");
          }}
        />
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
                    <Btn variant="primary" disabled={busy} onClick={openNewMeeting}>
                      {busy && !showStartDialog ? t("home.creating") : t("home.newMeeting")}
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
                    height={240}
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
                                displayName: defaultMeetingName,
                                participantId: "",
                              });
                              setDisplayName(defaultMeetingName);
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
                  value={authDisplayName}
                  onChange={(e) => setAuthDisplayName(e.target.value)}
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
                        displayName: defaultMeetingName,
                        participantId: "",
                        passcode: pwd,
                      });
                      setDisplayName(defaultMeetingName);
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
              <fieldset className="m-0 grid gap-2 border-0 p-0">
                <legend className="text-sm font-semibold text-ekd-charcoal">
                  {t("schedule.meetingId")}
                </legend>
                <label className="flex items-start gap-2 text-sm font-normal">
                  <input
                    type="radio"
                    name="schedule-id-mode"
                    checked={scheduleIdMode === "generate"}
                    onChange={() => setScheduleIdMode("generate")}
                  />
                  <span>{t("schedule.generateAuto")}</span>
                </label>
                <label className="flex items-start gap-2 text-sm font-normal">
                  <input
                    type="radio"
                    name="schedule-id-mode"
                    checked={scheduleIdMode === "pmi"}
                    disabled={!signedIn || !pmiDisplay}
                    onChange={() => setScheduleIdMode("pmi")}
                  />
                  <span>
                    <span className="block">{t("schedule.personalMeetingId")}</span>
                    {signedIn && pmiDisplay ? (
                      <span className="mt-0.5 block font-mono text-ekd-charcoal/80">{pmiDisplay}</span>
                    ) : (
                      <span className="mt-0.5 block text-ekd-charcoal/55">{t("schedule.pmiNeedSignIn")}</span>
                    )}
                  </span>
                </label>
              </fieldset>
              <div className="flex flex-wrap gap-3">
                <Btn
                  variant="primary"
                  onClick={() => {
                    if (!signedIn) {
                      go("auth");
                      return;
                    }
                    // Schedule save still stubbed; ID mode is wired for when createMeeting is hooked up.
                    void scheduleIdMode;
                    go("home");
                  }}
                >
                  {signedIn ? "Save draft (stub)" : "Sign in to schedule"}
                </Btn>
                <Btn onClick={() => go("home")}>Cancel</Btn>
              </div>
            </Panel>
          ) : null}

          {showStartDialog ? (
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-ekd-navy/45 p-4"
              role="presentation"
              onClick={() => {
                if (!busy) setShowStartDialog(false);
              }}
            >
              <div
                className="grid w-full max-w-md gap-3 rounded-[12px] border border-ekd-brown/15 bg-white p-5 shadow-lg"
                role="dialog"
                aria-modal="true"
                aria-labelledby="desktop-new-meeting-title"
                onClick={(e) => e.stopPropagation()}
              >
                <div>
                  <h2 id="desktop-new-meeting-title" className="font-display m-0 text-xl text-ekd-brown">
                    {t("home.newMeetingDialogTitle")}
                  </h2>
                  <p className="m-0 mt-1 text-sm text-ekd-charcoal/65">{t("home.newMeetingDialogLead")}</p>
                </div>
                <fieldset className="m-0 grid gap-2 border-0 p-0">
                  <legend className="text-sm font-semibold">{t("schedule.meetingId")}</legend>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="radio"
                      name="desktop-id-mode"
                      checked={meetingIdMode === "generate"}
                      onChange={() => setMeetingIdMode("generate")}
                    />
                    <span>{t("schedule.generateAuto")}</span>
                  </label>
                  <label className="flex items-start gap-2 text-sm">
                    <input
                      type="radio"
                      name="desktop-id-mode"
                      checked={meetingIdMode === "pmi"}
                      disabled={!pmiDisplay}
                      onChange={() => setMeetingIdMode("pmi")}
                    />
                    <span>
                      <span className="block">{t("schedule.personalMeetingId")}</span>
                      {pmiDisplay ? (
                        <span className="mt-0.5 block font-mono">{pmiDisplay}</span>
                      ) : (
                        <span className="mt-0.5 block text-ekd-charcoal/55">{t("schedule.pmiNeedSignIn")}</span>
                      )}
                    </span>
                  </label>
                </fieldset>
                {error ? <p className="m-0 text-sm text-ekd-maroon">{error}</p> : null}
                <div className="flex flex-wrap gap-2">
                  <Btn
                    variant="primary"
                    disabled={busy || (meetingIdMode === "pmi" && !pmiDisplay)}
                    onClick={confirmStartMeeting}
                  >
                    {busy ? t("home.creating") : t("home.startMeeting")}
                  </Btn>
                  <Btn disabled={busy} onClick={() => setShowStartDialog(false)}>
                    {t("home.cancel")}
                  </Btn>
                </div>
              </div>
            </div>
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
                  onBlur={() => {
                    if (!displayName.trim()) setDisplayName(defaultMeetingName);
                  }}
                  placeholder="Connect User"
                />
              </Field>
              {profileNameError ? (
                <p className="m-0 text-sm text-ekd-maroon" role="status">
                  {profileNameError}
                </p>
              ) : profileNameLoading ? (
                <p className="m-0 text-sm text-ekd-charcoal/65" role="status">
                  Loading your account name…
                </p>
              ) : null}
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
                <Btn
                  variant="primary"
                  disabled={busy || profileNameLoading}
                  onClick={() => void doJoin()}
                >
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
                Waiting room — the host will let you in.
                {isHost ? ` Waiting: ${waiting}` : ""}
              </p>
              {isHost ? (
                <Btn variant="primary" disabled={busy} onClick={() => void admitWaiting()}>
                  {busy ? "Admitting…" : "Admit all"}
                </Btn>
              ) : (
                <p className="m-0 text-sm text-ekd-charcoal/65">Please wait — the host will let you in.</p>
              )}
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
