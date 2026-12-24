import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { APP_VERSION } from "../version";
import {
  EMPTY_PROGRESS,
  isNoticeVisible,
  normalizeVersion,
  reduceDownloadEvent,
  shouldOfferUpdate,
  summarizeNotes,
  type DownloadProgress,
  type LastCheck,
  type UpdatePhase,
} from "./updateState";

interface PendingUpdate {
  version: string;
  currentVersion?: string;
  body?: string;
  download: (onEvent?: (event: never) => void) => Promise<void>;
  install: () => Promise<void>;
  close: () => Promise<void>;
}

const isTauri = () =>
  typeof window !== "undefined" &&
  ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

export const STARTUP_CHECK_DELAY_MS = 6_000;
export const PERIODIC_CHECK_INTERVAL_MS = 3 * 60 * 60 * 1000;
export const RESUME_CHECK_MIN_GAP_MS = 15 * 60 * 1000;
const CHECK_TIMEOUT_MS = 15_000;

/**
 * In-app updater state machine (Tauri plugin-updater).
 *
 *   idle → checking → (idle | available | error)
 *   available → downloading → ready → installing → (app relaunches)
 */
export function useUpdater() {
  const [phase, setPhase] = useState<UpdatePhase>("idle");
  const [version, setVersion] = useState("");
  const [notes, setNotes] = useState("");
  const [progress, setProgress] = useState<DownloadProgress>(EMPTY_PROGRESS);
  const [lastCheck, setLastCheck] = useState<LastCheck | null>(null);
  const [dismissedVersion, setDismissedVersion] = useState<string | null>(null);
  const [userInitiatedError, setUserInitiatedError] = useState(false);
  const [errorDetail, setErrorDetail] = useState("");

  const pendingRef = useRef<PendingUpdate | null>(null);
  const checkingRef = useRef(false);
  const phaseRef = useRef(phase);
  const lastCheckRef = useRef(lastCheck);
  phaseRef.current = phase;
  lastCheckRef.current = lastCheck;

  const noticeVisible = useMemo(
    () =>
      isNoticeVisible({
        phase,
        version,
        dismissedVersion,
        userInitiated: userInitiatedError,
      }),
    [phase, version, dismissedVersion, userInitiatedError],
  );

  const releasePending = useCallback(async () => {
    const old = pendingRef.current;
    pendingRef.current = null;
    try {
      await old?.close();
    } catch {
      /* resource already gone */
    }
  }, []);

  const checkNow = useCallback(
    async (manual = false): Promise<void> => {
      if (checkingRef.current) return;
      const current = phaseRef.current;
      if (current === "downloading" || current === "installing" || current === "ready") return;
      if (!isTauri()) {
        setLastCheck({ at: Date.now(), result: "upToDate" });
        return;
      }
      checkingRef.current = true;
      if (manual) {
        setDismissedVersion(null);
        setUserInitiatedError(false);
        setErrorDetail("");
        setPhase("checking");
      }
      try {
        const { check } = await import("@tauri-apps/plugin-updater");
        const update = (await check({ timeout: CHECK_TIMEOUT_MS })) as PendingUpdate | null;
        const markUpToDate = async () => {
          await releasePending();
          setVersion("");
          setNotes("");
          setPhase("idle");
          setLastCheck({ at: Date.now(), result: "upToDate" });
        };
        if (!update) {
          await markUpToDate();
          return;
        }
        const remote = normalizeVersion(update.version);
        if (!shouldOfferUpdate(remote, [APP_VERSION, update.currentVersion ?? ""])) {
          await markUpToDate();
          return;
        }
        await releasePending();
        pendingRef.current = update;
        setVersion(remote);
        setNotes(summarizeNotes(update.body));
        setPhase("available");
        setLastCheck({ at: Date.now(), result: "available", version: remote });
      } catch (err) {
        setLastCheck({ at: Date.now(), result: "error" });
        if (manual) {
          const raw = err instanceof Error ? err.message : String(err);
          setErrorDetail(
            /valid release JSON|latest\.json|404|Not Found/i.test(raw)
              ? "Update feed is still publishing installers for the latest tag. Try again in a few minutes."
              : raw,
          );
          setUserInitiatedError(true);
          setPhase("error");
        } else {
          setPhase("idle");
        }
      } finally {
        checkingRef.current = false;
      }
    },
    [releasePending],
  );

  const scheduleBackgroundChecks = useCallback((): (() => void) => {
    const timers: number[] = [];
    timers.push(window.setTimeout(() => void checkNow(false), STARTUP_CHECK_DELAY_MS));
    timers.push(window.setInterval(() => void checkNow(false), PERIODIC_CHECK_INTERVAL_MS));

    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      const lastAt = lastCheckRef.current?.at ?? 0;
      if (Date.now() - lastAt < RESUME_CHECK_MIN_GAP_MS) return;
      void checkNow(false);
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      for (const id of timers) {
        window.clearTimeout(id);
        window.clearInterval(id);
      }
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [checkNow]);

  const downloadUpdate = useCallback(async (): Promise<boolean> => {
    if (!pendingRef.current || phaseRef.current === "downloading") return false;
    setUserInitiatedError(false);
    setErrorDetail("");
    setProgress(EMPTY_PROGRESS);
    setPhase("downloading");
    try {
      await pendingRef.current.download((event) => {
        setProgress((prev) => reduceDownloadEvent(prev, event as never));
      });
      setProgress((prev) => ({ ...prev, percent: 100 }));
      setPhase("ready");
      return true;
    } catch (err) {
      setErrorDetail(err instanceof Error ? err.message : String(err));
      setUserInitiatedError(true);
      setPhase("error");
      return false;
    }
  }, []);

  const restartApp = useCallback(async (): Promise<void> => {
    if (!pendingRef.current || phaseRef.current === "installing") return;
    setPhase("installing");
    try {
      await pendingRef.current.install();
      const { relaunch } = await import("@tauri-apps/plugin-process");
      await relaunch();
    } catch (err) {
      setErrorDetail(err instanceof Error ? err.message : String(err));
      setUserInitiatedError(true);
      setPhase("error");
    }
  }, []);

  /** One tap: download, then install and restart unless that would cut off a meeting. */
  const updateNow = useCallback(
    async (canRestart: () => boolean): Promise<void> => {
      if ((await downloadUpdate()) && canRestart()) await restartApp();
    },
    [downloadUpdate, restartApp],
  );

  const dismiss = useCallback(() => {
    setDismissedVersion(version);
  }, [version]);

  const reopen = useCallback(() => {
    setDismissedVersion(null);
  }, []);

  const retry = useCallback(async () => {
    setUserInitiatedError(false);
    setErrorDetail("");
    if (pendingRef.current) {
      setPhase("available");
      await downloadUpdate();
      return;
    }
    setPhase("idle");
    await checkNow(true);
  }, [checkNow, downloadUpdate]);

  useEffect(() => scheduleBackgroundChecks(), [scheduleBackgroundChecks]);

  return {
    phase,
    version,
    notes,
    progress,
    lastCheck,
    errorDetail,
    noticeVisible,
    checkNow,
    downloadUpdate,
    updateNow,
    restartApp,
    dismiss,
    reopen,
    retry,
  };
}

export type Updater = ReturnType<typeof useUpdater>;
