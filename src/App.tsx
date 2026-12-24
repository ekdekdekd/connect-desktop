import { useEffect, useState, useRef } from "react";
import { getCurrent, onOpenUrl } from "@tauri-apps/plugin-deep-link";
import { openUrl } from "@tauri-apps/plugin-opener";
import { api, apiBase, ApiError, getAccessToken, setAccessToken, type JoinContext, type Meeting } from "./api";
import { AppSidebar } from "./AppSidebar";
import { acceptSignIn, startSignIn } from "./authDeepLink";
import { getRememberedDisplayName, normalizeDisplayName, rememberDisplayName } from "./displayName";
import { getLocale, initLocale, setLocale, subscribeLocale, t, type Locale } from "./i18n";
import { joinErrorMessage } from "./joinErrors";
import type { MeetingIdMode } from "./MeetingIdChoice";
import type { Screen } from "./navigation";
import { RoomView } from "./room/RoomView";
import { AfterScreen } from "./screens/AfterScreen";
import { AuthScreen } from "./screens/AuthScreen";
import { HomeScreen } from "./screens/HomeScreen";
import { JoinScreen } from "./screens/JoinScreen";
import { LobbyScreen } from "./screens/LobbyScreen";
import { MeetingsScreen } from "./screens/MeetingsScreen";
import { PrejoinScreen } from "./screens/PrejoinScreen";
import { ScheduleScreen } from "./screens/ScheduleScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { StartMeetingDialog } from "./screens/StartMeetingDialog";
import { useUpdater } from "./services/updater";
import { Btn } from "./ui";
import { UpdateNotice } from "./UpdateNotice";
import { usePersonalRoom } from "./usePersonalRoom";

export default function App() {
  const [screen, setScreen] = useState<Screen>("home");
  const [join, setJoin] = useState<JoinContext | null>(null);
  const [passcode, setPasscode] = useState("");
  const [signedIn, setSignedIn] = useState(!!getAccessToken());
  const [displayName, setDisplayName] = useState(() =>
    getAccessToken() ? "" : getRememberedDisplayName(),
  );
  const [accountName, setAccountName] = useState("");
  const [profileNameLoading, setProfileNameLoading] = useState(!!getAccessToken());
  const [profileNameError, setProfileNameError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [waiting, setWaiting] = useState(0);
  const [isHost, setIsHost] = useState(false);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [locale, setLocaleState] = useState<Locale>("en");
  const [showStartDialog, setShowStartDialog] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const updater = useUpdater();
  const personalRoom = usePersonalRoom(signedIn, () => {
    setAccessToken(null);
    setSignedIn(false);
    setAuthNotice(t("auth.sessionExpired"));
  });
  const go = (next: Screen) => {
    setError("");
    setScreen(next);
  };
  const immersive = screen === "room";
  const screenRef = useRef(screen);
  screenRef.current = screen;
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
        const token = acceptSignIn(raw);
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

  async function signIn(email: string, password: string, authDisplayName: string) {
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
      await openUrl(`${apiBase()}/auth/google?client=desktop&nonce=${startSignIn()}`);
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

  function openNewMeeting() {
    setError("");
    if (!signedIn) {
      void createInstantMeeting("generate");
      return;
    }
    setShowStartDialog(true);
  }

  function openMeeting(meetingId: string, withPasscode?: string) {
    setJoin({ meetingId, displayName: defaultMeetingName, participantId: "", passcode: withPasscode });
    setDisplayName(defaultMeetingName);
    go("prejoin");
  }

  async function createInstantMeeting(mode: MeetingIdMode) {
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
      const meetingId = join?.meetingId;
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
            <UpdateNotice
              updater={updater}
              onUpdate={() => void updater.updateNow(() => screenRef.current !== "room")}
            />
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

          {screen === "home" ? <HomeScreen meetings={meetings} error={error} go={go} onOpen={openMeeting} /> : null}

          {screen === "meetings" ? <MeetingsScreen meetings={meetings} go={go} onOpen={openMeeting} /> : null}

          {screen === "auth" ? (
            <AuthScreen
              busy={busy}
              error={error}
              onGoogle={() => void googleSignIn()}
              onSignIn={(email, password, name) => void signIn(email, password, name)}
              go={go}
            />
          ) : null}

          {screen === "join" ? (
            <JoinScreen
              onContinue={(meetingId, pwd) => {
                setPasscode(pwd ?? "");
                openMeeting(meetingId, pwd);
              }}
              onError={setError}
              go={go}
            />
          ) : null}

          {screen === "schedule" ? <ScheduleScreen signedIn={signedIn} personalRoom={personalRoom} onError={setError} go={go} /> : null}

          {showStartDialog ? (
            <StartMeetingDialog
              busy={busy}
              error={error}
              signedIn={signedIn}
              personalRoom={personalRoom}
              onStart={(mode) => void createInstantMeeting(mode)}
              onClose={() => setShowStartDialog(false)}
            />
          ) : null}

          {screen === "prejoin" ? (
            <PrejoinScreen
              meetingId={join?.meetingId ?? ""}
              displayName={displayName}
              setDisplayName={setDisplayName}
              defaultMeetingName={defaultMeetingName}
              passcode={passcode}
              setPasscode={setPasscode}
              profileNameError={profileNameError}
              profileNameLoading={profileNameLoading}
              busy={busy}
              error={error}
              onJoin={() => void doJoin()}
              go={go}
            />
          ) : null}

          {screen === "lobby" ? <LobbyScreen isHost={isHost} waiting={waiting} busy={busy} onAdmit={() => void admitWaiting()} /> : null}

          {screen === "after" ? <AfterScreen go={go} /> : null}

          {screen === "settings" ? <SettingsScreen locale={locale} updater={updater} go={go} /> : null}
            </main>
          </div>
        </div>
      )}
    </>
  );
}
