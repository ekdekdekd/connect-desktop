import { t } from "../i18n";
import { useState } from "react";
import { DraggableDialog } from "../DraggableDialog";
import { MeetingIdChoice, type MeetingIdMode } from "../MeetingIdChoice";
import type { PersonalRoom } from "../usePersonalRoom";
import { Btn } from "../ui";

export function StartMeetingDialog({
  busy,
  error,
  signedIn,
  personalRoom,
  onStart,
  onClose,
}: {
  busy: boolean;
  error: string;
  signedIn: boolean;
  personalRoom: PersonalRoom;
  onStart: (mode: MeetingIdMode) => void;
  onClose: () => void;
}) {
  const [meetingIdMode, setMeetingIdMode] = useState<MeetingIdMode>("generate");

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-ekd-navy/45 p-4"
      role="presentation"
      onClick={() => {
        if (!busy) onClose();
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
          pmiLoading={personalRoom.loading}
          pmiDisplay={personalRoom.display}
          pmiError={personalRoom.error}
          onChange={setMeetingIdMode}
          onRetry={personalRoom.retry}
        />
        {error ? <p className="m-0 text-sm text-ekd-maroon">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Btn
            variant="primary"
            disabled={busy || (meetingIdMode === "pmi" && !personalRoom.display)}
            onClick={() => onStart(meetingIdMode)}
          >
            {busy ? t("home.creating") : t("home.startMeeting")}
          </Btn>
          <Btn disabled={busy} onClick={onClose}>
            {t("home.cancel")}
          </Btn>
        </div>
      </DraggableDialog>
    </div>
  );
}
