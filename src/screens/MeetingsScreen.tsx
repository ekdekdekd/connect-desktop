import { t } from "../i18n";
import type { Meeting } from "../api";
import { MeetingRow } from "../MeetingRow";
import type { Screen } from "../navigation";
import { Btn } from "../ui";

export function MeetingsScreen({
  meetings,
  go,
  onOpen,
}: {
  meetings: Meeting[];
  go: (screen: Screen) => void;
  onOpen: (id: string) => void;
}) {
  return (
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
            <MeetingRow key={meeting.id} meeting={meeting} onOpen={onOpen} />
          ))}
        </ul>
      )}
    </section>
  );
}
