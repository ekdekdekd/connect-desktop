import { t } from "../i18n";
import { useState } from "react";
import { api, ApiError } from "../api";
import { MeetingIdChoice, type MeetingIdMode } from "../MeetingIdChoice";
import type { Screen } from "../navigation";
import type { PersonalRoom } from "../usePersonalRoom";
import { Btn, Field, Panel, inputClass } from "../ui";

export function ScheduleScreen({
  signedIn,
  personalRoom,
  onError,
  go,
}: {
  signedIn: boolean;
  personalRoom: PersonalRoom;
  onError: (message: string) => void;
  go: (screen: Screen) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [scheduleTitle, setScheduleTitle] = useState("Team meeting");
  const [scheduleStart, setScheduleStart] = useState("");
  const [schedulePasscode, setSchedulePasscode] = useState("");
  const [scheduleLobby, setScheduleLobby] = useState(true);
  const [scheduleIdMode, setScheduleIdMode] = useState<MeetingIdMode>("generate");

  async function saveSchedule() {
    if (!signedIn) {
      go("auth");
      return;
    }
    const startsAt = new Date(scheduleStart);
    if (Number.isNaN(startsAt.getTime())) {
      onError("Choose a start time.");
      return;
    }
    setBusy(true);
    onError("");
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
      onError(e instanceof ApiError ? e.message : "Could not save the meeting");
    } finally {
      setBusy(false);
    }
  }

  return (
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
        pmiLoading={personalRoom.loading}
        pmiDisplay={personalRoom.display}
        pmiError={personalRoom.error}
        onChange={setScheduleIdMode}
        onRetry={personalRoom.retry}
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
  );
}
