import { t } from "../i18n";
import { DevicePreview } from "../DevicePreview";
import type { Screen } from "../navigation";
import { Btn, Field, Panel, inputClass } from "../ui";

export function PrejoinScreen({
  meetingId,
  displayName,
  setDisplayName,
  defaultMeetingName,
  passcode,
  setPasscode,
  profileNameError,
  profileNameLoading,
  busy,
  error,
  onJoin,
  go,
}: {
  meetingId: string;
  displayName: string;
  setDisplayName: (name: string) => void;
  defaultMeetingName: string;
  passcode: string;
  setPasscode: (passcode: string) => void;
  profileNameError: string;
  profileNameLoading: boolean;
  busy: boolean;
  error: string;
  onJoin: () => void;
  go: (screen: Screen) => void;
}) {
  return (
    <Panel>
      <h1 className="font-display m-0 text-[2rem] text-ekd-brown">Pre-join check</h1>
      <p className="m-0 text-sm text-ekd-charcoal/65">
        Meeting: {meetingId || "—"}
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
          onClick={onJoin}
        >
          {busy ? "Joining…" : "Join"}
        </Btn>
        <Btn onClick={() => go("join")}>Back</Btn>
      </div>
      </div>
      </div>
    </Panel>
  );
}
