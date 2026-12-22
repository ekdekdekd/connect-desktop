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
import { prefersOriginalSound, setPrefersOriginalSound } from "./soundSetting";
import { APP_VERSION } from "./version";
import { joinErrorMessage } from "./joinErrors";
import { RoomView } from "./room/RoomView";
import { AppSidebar } from "./AppSidebar";
import { DevicePreview } from "./DevicePreview";
import { DraggableDialog } from "./DraggableDialog";
import { MeetingIdChoice, type MeetingIdMode } from "./MeetingIdChoice";
import {
  getRememberedDisplayName,
  normalizeDisplayName,
  rememberDisplayName,
} from "./displayName";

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
      className={`grid gap-3 rounded-[10px] border border-ekd-brown/10 bg-white/70 p-6 ${className}`}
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
  const [meetingIdMode, setMeetingIdMode] = useState<MeetingIdMode>("generate");
  const [pmiDisplay, setPmiDisplay] = useState("");
  const [pmiLoading, setPmiLoading] = useState(false);
  const [pmiError, setPmiError] = useState("");
  const [pmiReload, setPmiReload] = useState(0);
  const [authNotice, setAuthNotice] = useState("");
  const [scheduleIdMode, setScheduleIdMode] = useState<MeetingIdMode>("generate");
  const [scheduleTitle, setScheduleTitle] = useState("Team meeting");
  const [scheduleStart, setScheduleStart] = useState("");
  const [schedulePasscode, setSchedulePasscode] = useState("");
  const [scheduleLobby, setScheduleLobby] = useState(true);
  const [originalSound, setOriginalSound] = useState(prefersOriginalSound);
  const updater = useUpdater();
  const go = (next: Screen) => {
    setError("");
    setScreen(next);
  };
  const immersive = screen === "room";
  const updateStatus = describeLastCheck(updater.lastCheck, updater.phase);
  const localeTag = locale === "zh" ? "zh-CN" : locale;
  const pageTitle: Record<Screen, string> = {
    home: t("nav.home"),
    meetings: t("nav.meetings"),
    auth: t("auth.title"),
    join: t("nav.join"),
    schedule: t("nav.schedule"),
    prejoin: "Pre-join check",
    lobby: "Meeting lobby",
    room: "Meeting",
    after: "Meeting ended",
    settings: t("nav.settings"),
  };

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
        setAuthNotice("");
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
        if (cause instanceof ApiError && cause.status === 401) {
          setAccessToken(null);
          setSignedIn(false);
          setAccountName("");
          setAuthNotice(t("auth.sessionExpired"));
          return;
        }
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
      return;
    }
    let active = true;
    void api
      .listMeetings()
      .then((r) => {
        if (active) setMeetings(r.items.filter((m) => m.status !== "ended"));
      })
      .catch(() => {
        if (active) setMeetings([]);
      });
    return () => {
      active = false;
    };
  }, [screen, signedIn]);

  useEffect(() => {
    if (!signedIn || !getAccessToken()) {
      setPmiDisplay("");
      setPmiLoading(false);
      setPmiError("");
      setMeetingIdMode("generate");
      setScheduleIdMode("generate");
      return;
    }

    let active = true;
    setPmiLoading(true);
    setPmiError("");
    void api
      .getPersonalRoom()
      .then((room) => {
        if (!active) return;
        const display = room.meeting_id_display || room.meeting.id;
        setPmiDisplay(display);
        if (!display) setPmiError(t("schedule.pmiUnavailable"));
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setPmiDisplay("");
        if (cause instanceof ApiError && cause.status === 401) {
          setAccessToken(null);
          setSignedIn(false);
          setAuthNotice(t("auth.sessionExpired"));
          return;
        }
        setPmiError(
          cause instanceof ApiError ? cause.message : t("schedule.pmiUnavailable"),
        );
      })
      .finally(() => {
        if (active) setPmiLoading(false);
      });

    return () => {
      active = false;
    };
  }, [signedIn, pmiReload]);

  function retryPersonalRoom() {
    setPmiReload((current) => current + 1);
  }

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
      setAuthNotice("");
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
    setAuthNotice("");
  }

  async function saveSchedule() {
    if (!signedIn) {
      go("auth");
      return;
    }
    const startsAt = new Date(scheduleStart);
    if (Number.isNaN(startsAt.getTime())) {
      setError("Choose a start time.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await api.createMeeting(
        scheduleTitle.trim() || "Team meeting",
        scheduleLobby,
        scheduleIdMode === "pmi" ? undefined : schedulePasscode || undefined,
        { meetingIdMode: scheduleIdMode, startsAt },
      );
      setScheduleStart("");
      setSchedulePasscode("");
      go("meetings");
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save the meeting");
    } finally {
      setBusy(false);
    }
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
    <>
      {immersive && join ? (
        <RoomView
          join={join}
          onLeave={() => {
            setJoin(null);
            go("after");
          }}
        />
      ) : (
        <div className="flex h-dvh overflow-hidden bg-[#f3f4f6] text-ekd-charcoal">
          <AppSidebar
            screen={screen}
            signedIn={signedIn}
            displayName={accountName || defaultMeetingName}
            locale={locale}
            onNavigate={go}
            onSignOut={() => void signOut()}
            onLocaleChange={setLocale}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex min-h-[68px] shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-7">
              <div className="min-w-0">
                <h1 className="m-0 truncate text-lg font-semibold tracking-tight text-ekd-brown">
                  {pageTitle[screen]}
                </h1>
              </div>
              {["home", "meetings", "join", "schedule", "settings"].includes(screen) ? (
                <Btn
                  variant="primary"
                  className="shrink-0 !px-3.5 !py-2 text-sm"
                  disabled={busy}
                  onClick={openNewMeeting}
                >
                  {busy && !showStartDialog ? t("home.creating") : t("home.newMeeting")}
                </Btn>
              ) : null}
            </header>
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
            <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 md:px-6">
          {authNotice && screen !== "auth" ? (
            <div
              className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ekd-maroon/20 bg-white px-4 py-3"
              role="alert"
            >
              <p className="m-0 text-sm text-ekd-maroon">{authNotice}</p>
              <Btn onClick={() => go("auth")}>{t("nav.signIn")}</Btn>
            </div>
          ) : null}
          {error && screen !== "home" && screen !== "auth" ? (
            <p className="mb-4 text-sm text-ekd-maroon" role="alert">
              {error}
            </p>
          ) : null}

          {screen === "home" ? (
            <div className="grid w-full gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] xl:items-start [&>:first-child]:xl:col-span-2">
              <section className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div>
                  <p className="m-0 text-xs font-semibold uppercase tracking-[0.12em] text-ekd-navy/65">
                    Ready when you are
                  </p>
                  <h2 className="font-display m-0 mt-1 text-2xl text-ekd-brown">
                    Meet, without the setup.
                  </h2>
                  <p className="m-0 mt-1 text-sm text-ekd-charcoal/60">
                    Start a new room or join with a meeting link or ID.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Btn onClick={() => go("join")}>{t("home.join")}</Btn>
                </div>
              </section>

              {error ? (
                <p className="m-0 rounded-md border border-ekd-maroon/20 bg-white px-4 py-3 text-sm text-ekd-maroon xl:col-span-2" role="alert">
                  {error}
                </p>
              ) : null}

              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
                  <div>
                    <h2 className="m-0 text-sm font-semibold text-ekd-brown">Upcoming meetings</h2>
                    <p className="m-0 mt-1 text-xs text-ekd-charcoal/55">
                      Meetings linked to your account
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-ekd-navy hover:bg-slate-50"
                      onClick={() => go("meetings")}
                    >
                      View all
                    </button>
                    <button
                      type="button"
                      className="rounded-md px-2.5 py-1.5 text-xs font-semibold text-ekd-navy hover:bg-slate-50"
                      onClick={() => go("schedule")}
                    >
                      {t("nav.schedule")}
                    </button>
                  </div>
                </div>
                {meetings.length === 0 ? (
                  <div className="px-5 py-10 text-center">
                    <p className="m-0 text-sm font-medium text-ekd-charcoal/75">No upcoming meetings</p>
                    <p className="m-0 mt-1 text-xs text-ekd-charcoal/50">
                      Start an instant meeting or join one using an invitation.
                    </p>
                  </div>
                ) : (
                  <ul className="m-0 divide-y divide-slate-100 p-0">
                    {meetings.slice(0, 3).map((meeting) => (
                      <li
                        key={meeting.id}
                        className="flex items-center justify-between gap-4 px-5 py-3.5"
                      >
                        <div className="min-w-0">
                          <strong className="block truncate text-sm text-ekd-brown">{meeting.title}</strong>
                          <span className="mt-1 block truncate text-xs text-ekd-charcoal/55">
                            {meeting.status} <span className="px-1">·</span> {meeting.id}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="shrink-0 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekd-navy hover:bg-slate-50"
                          onClick={() => {
                            setJoin({
                              meetingId: meeting.id,
                              displayName: defaultMeetingName,
                              participantId: "",
                            });
                            setDisplayName(defaultMeetingName);
                            go("prejoin");
                          }}
                        >
                          Open
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1">
                <button
                  type="button"
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-ekd-gold/55"
                  onClick={() => go("join")}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ekd-navy/5 text-ekd-navy" aria-hidden="true">
                    ↗
                  </span>
                  <span>
                    <strong className="block text-sm text-ekd-brown">Join with a link</strong>
                    <span className="mt-1 block text-xs text-ekd-charcoal/55">
                      Enter a meeting link or ID
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:border-ekd-gold/55"
                  onClick={() => go("settings")}
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ekd-navy/5 text-ekd-navy" aria-hidden="true">
                    ⚙
                  </span>
                  <span>
                    <strong className="block text-sm text-ekd-brown">Preferences</strong>
                    <span className="mt-1 block text-xs text-ekd-charcoal/55">
                      Language and app updates
                    </span>
                  </span>
                </button>
              </div>
            </div>
          ) : null}

          {screen === "meetings" ? (
            <section className="w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4">
                <div>
                  <h2 className="m-0 text-sm font-semibold text-ekd-brown">Your meetings</h2>
                  <p className="m-0 mt-1 text-xs text-ekd-charcoal/55">
                    Start a new room or continue to a scheduled meeting.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-ekd-charcoal/70">
                  {meetings.length}
                </span>
              </div>
              {meetings.length === 0 ? (
                <div className="px-5 py-12 text-center">
                  <p className="m-0 text-sm font-medium text-ekd-charcoal/75">No upcoming meetings</p>
                  <p className="m-0 mt-1 text-xs text-ekd-charcoal/50">
                    Your upcoming meetings will appear here.
                  </p>
                  <Btn className="mt-4" onClick={() => go("schedule")}>
                    {t("nav.schedule")}
                  </Btn>
                </div>
              ) : (
                <ul className="m-0 divide-y divide-slate-100 p-0">
                  {meetings.map((meeting) => (
                    <li
                      key={meeting.id}
                      className="flex items-center justify-between gap-4 px-5 py-3.5"
                    >
                      <div className="min-w-0">
                        <strong className="block truncate text-sm text-ekd-brown">{meeting.title}</strong>
                        <span className="mt-1 block truncate text-xs text-ekd-charcoal/55">
                          {meeting.status} <span className="px-1">·</span> {meeting.id}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="shrink-0 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekd-navy hover:bg-slate-50"
                        onClick={() => {
                          setJoin({
                            meetingId: meeting.id,
                            displayName: defaultMeetingName,
                            participantId: "",
                          });
                          setDisplayName(defaultMeetingName);
                          go("prejoin");
                        }}
                      >
                        Open
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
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
            <div className="grid items-start gap-6 lg:grid-cols-2">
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
              <div className="grid items-start gap-x-6 gap-y-3 lg:grid-cols-2">
              <div className="grid gap-3">
              <Field id="title" label="Title">
                <input id="title" className={inputClass} value={scheduleTitle} onChange={(e) => setScheduleTitle(e.target.value)} />
              </Field>
              <Field id="when" label="Start (local)">
                <input
                  id="when"
                  className={inputClass}
                  type="datetime-local"
                  value={scheduleStart}
                  onChange={(e) => setScheduleStart(e.target.value)}
                />
              </Field>
              {scheduleIdMode === "generate" ? (
                <Field id="schedule-pass" label={t("join.passcode")}>
                  <input
                    id="schedule-pass"
                    className={inputClass}
                    type="password"
                    autoComplete="off"
                    value={schedulePasscode}
                    onChange={(e) => setSchedulePasscode(e.target.value)}
                  />
                </Field>
              ) : null}
              </div>
              <div className="grid gap-3">
              <MeetingIdChoice
                mode={scheduleIdMode}
                name="schedule-id-mode"
                signedIn={signedIn}
                pmiLoading={pmiLoading}
                pmiDisplay={pmiDisplay}
                pmiError={pmiError}
                onChange={setScheduleIdMode}
                onRetry={retryPersonalRoom}
              />
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" checked={scheduleLobby} onChange={(e) => setScheduleLobby(e.target.checked)} />
                Waiting room: you let people in
              </label>
              </div>
              </div>
              <div className="flex flex-wrap gap-3">
                <Btn
                  variant="primary"
                  disabled={busy || (signedIn && !scheduleStart)}
                  onClick={() => void saveSchedule()}
                >
                  {!signedIn ? "Sign in to schedule" : busy ? "Saving…" : "Save meeting"}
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
              <DraggableDialog
                titleId="desktop-new-meeting-title"
                title={t("home.newMeetingDialogTitle")}
                description={t("home.newMeetingDialogLead")}
              >
                <MeetingIdChoice
                  mode={meetingIdMode}
                  name="desktop-id-mode"
                  signedIn={signedIn}
                  pmiLoading={pmiLoading}
                  pmiDisplay={pmiDisplay}
                  pmiError={pmiError}
                  onChange={setMeetingIdMode}
                  onRetry={retryPersonalRoom}
                />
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
              </DraggableDialog>
            </div>
          ) : null}

          {screen === "prejoin" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Pre-join check</h1>
              <p className="m-0 text-sm text-ekd-charcoal/65">
                Meeting: {join?.meetingId || parseMeetingId(meetingInput) || "—"}
              </p>
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
              <DevicePreview />
              <div className="grid gap-3">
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
              </div>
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
              <Btn variant="primary" className="w-fit" onClick={() => go("home")}>
                Back to home
              </Btn>
            </Panel>
          ) : null}

          {screen === "settings" ? (
            <Panel>
              <h1 className="font-display m-0 text-[2rem] text-ekd-brown">{t("settings.title")}</h1>
              <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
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
              <label className="flex items-start gap-3 rounded-[10px] border border-ekd-brown/10 p-4">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={originalSound}
                  onChange={(e) => {
                    setOriginalSound(e.target.checked);
                    setPrefersOriginalSound(e.target.checked);
                  }}
                />
                <span>
                  <strong className="block text-sm">Original sound</strong>
                  <span className="text-sm text-ekd-charcoal/65">
                    For music and instruments. Turns off noise and echo removal from your next meeting.
                  </span>
                </span>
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
              </div>
              <p className="m-0 text-sm text-ekd-charcoal/55">
                API: {apiBase()}
              </p>
              <Btn className="w-fit" onClick={() => go("home")}>Done</Btn>
            </Panel>
          ) : null}
            </main>
          </div>
        </div>
      )}
    </>
  );
}
