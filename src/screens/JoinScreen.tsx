import { t } from "../i18n";
import { useState } from "react";
import { parseMeetingId, parsePasscodeFromLink } from "../api";
import type { Screen } from "../navigation";
import { Btn, Field, Panel, inputClass } from "../ui";

export function JoinScreen({
  onContinue,
  onError,
  go,
}: {
  onContinue: (meetingId: string, passcode?: string) => void;
  onError: (message: string) => void;
  go: (screen: Screen) => void;
}) {
  const [meetingInput, setMeetingInput] = useState("");
  const [passcode, setPasscode] = useState("");

  function next() {
    const meetingId = parseMeetingId(meetingInput);
    if (!meetingId) {
      onError(t("join.needMeeting"));
      return;
    }
    onContinue(meetingId, passcode || parsePasscodeFromLink(meetingInput) || undefined);
  }

  return (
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
            onClick={next}
          >
            {t("join.continue")}
          </Btn>
          <Btn onClick={() => go("home")}>Cancel</Btn>
        </div>
      </Panel>
    </div>
  );
}
