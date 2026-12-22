import { t } from "../i18n";
import type { Meeting } from "../api";
import { MeetingRow } from "../MeetingRow";
import type { Screen } from "../navigation";
import { Btn } from "../ui";

export function HomeScreen({
  meetings,
  error,
  go,
  onOpen,
}: {
  meetings: Meeting[];
  error: string;
  go: (screen: Screen) => void;
  onOpen: (id: string) => void;
}) {
  return (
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
              <MeetingRow key={meeting.id} meeting={meeting} onOpen={onOpen} />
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
  );
}
