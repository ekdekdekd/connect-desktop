import { t } from "./i18n";

export type MeetingIdMode = "generate" | "pmi";

type MeetingIdChoiceProps = {
  mode: MeetingIdMode;
  name: string;
  signedIn: boolean;
  pmiLoading: boolean;
  pmiDisplay: string;
  pmiError: string;
  onChange: (mode: MeetingIdMode) => void;
  onRetry: () => void;
};

export function MeetingIdChoice({
  mode,
  name,
  signedIn,
  pmiLoading,
  pmiDisplay,
  pmiError,
  onChange,
  onRetry,
}: MeetingIdChoiceProps) {
  return (
    <>
      <fieldset className="m-0 grid gap-2 border-0 p-0">
        <legend className="text-sm font-semibold text-ekd-charcoal">
          {t("schedule.meetingId")}
        </legend>
        <label className="flex items-start gap-2 text-sm font-normal">
          <input
            type="radio"
            name={name}
            checked={mode === "generate"}
            onChange={() => onChange("generate")}
          />
          <span>{t("schedule.generateAuto")}</span>
        </label>
        <label className="flex items-start gap-2 text-sm font-normal">
          <input
            type="radio"
            name={name}
            checked={mode === "pmi"}
            disabled={!signedIn || pmiLoading || !pmiDisplay}
            onChange={() => onChange("pmi")}
          />
          <span>
            <span className="block">{t("schedule.personalMeetingId")}</span>
            {pmiDisplay ? (
              <span className="mt-0.5 block font-mono text-ekd-charcoal/80">{pmiDisplay}</span>
            ) : (
              <span
                className="mt-0.5 block text-ekd-charcoal/55"
                role={signedIn && pmiLoading ? "status" : undefined}
              >
                {!signedIn
                  ? t("schedule.pmiNeedSignIn")
                  : pmiLoading
                    ? t("schedule.pmiLoading")
                    : t("schedule.pmiUnavailable")}
              </span>
            )}
          </span>
        </label>
      </fieldset>
      {signedIn && pmiError ? (
        <div className="flex flex-wrap items-center justify-between gap-2" role="alert">
          <p className="m-0 min-w-0 flex-1 text-sm text-ekd-maroon">{pmiError}</p>
          <button
            type="button"
            className="rounded-md border border-ekd-navy/35 px-3 py-1.5 text-sm font-semibold text-ekd-navy hover:bg-ekd-navy/5"
            onClick={onRetry}
          >
            {t("common.retry")}
          </button>
        </div>
      ) : null}
    </>
  );
}
