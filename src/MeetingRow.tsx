import type { Meeting } from "./api";

export function MeetingRow({ meeting, onOpen }: { meeting: Meeting; onOpen: (id: string) => void }) {
  return (
    <li className="flex items-center justify-between gap-4 px-5 py-3.5">
      <div className="min-w-0">
        <strong className="block truncate text-sm text-ekd-brown">{meeting.title}</strong>
        <span className="mt-1 block truncate text-xs text-ekd-charcoal/55">
          {meeting.status} <span className="px-1">·</span> {meeting.id}
        </span>
      </div>
      <button
        type="button"
        className="shrink-0 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-ekd-navy hover:bg-slate-50"
        onClick={() => onOpen(meeting.id)}
      >
        Open
      </button>
    </li>
  );
}
