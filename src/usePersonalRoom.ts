import { useEffect, useRef, useState } from "react";
import { api, ApiError, getAccessToken } from "./api";
import { t } from "./i18n";

export type PersonalRoom = {
  display: string;
  loading: boolean;
  error: string;
  retry: () => void;
};

/** Loads the signed-in person's own meeting ID. */
export function usePersonalRoom(signedIn: boolean, onSessionExpired: () => void): PersonalRoom {
  const [display, setDisplay] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const expired = useRef(onSessionExpired);
  expired.current = onSessionExpired;

  useEffect(() => {
    setDisplay("");
    setError("");
    if (!signedIn || !getAccessToken()) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    void api
      .getPersonalRoom()
      .then((room) => {
        if (!active) return;
        const id = room.meeting_id_display || room.meeting.id;
        setDisplay(id);
        if (!id) setError(t("schedule.pmiUnavailable"));
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (cause instanceof ApiError && cause.status === 401) {
          expired.current();
          return;
        }
        setError(cause instanceof ApiError ? cause.message : t("schedule.pmiUnavailable"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [signedIn, attempt]);

  return { display, loading, error, retry: () => setAttempt((n) => n + 1) };
}
