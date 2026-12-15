import { useEffect, useMemo, useState } from "react";
import type { BreakoutConfig, BreakoutRoom } from "../api";

export type BreakoutPerson = { id: string; label: string };

type RoomDraft = {
  id?: string;
  name: string;
  assignments: string[];
  open?: boolean;
};

type Props = {
  config: BreakoutConfig | null;
  people: BreakoutPerson[];
  busy?: boolean;
  isHost?: boolean;
  inBreakout?: boolean;
  onSave: (rooms: RoomDraft[], durationSec: number, allowReturn: boolean) => void;
  onOpen: (rooms: RoomDraft[], durationSec: number, allowReturn: boolean) => void;
  onCloseAll: () => void;
  onCloseRoom: (roomId: string) => void;
  onAutoAssign: (rooms: RoomDraft[], durationSec: number, allowReturn: boolean) => void;
  onBroadcast: (message: string) => void;
  onReturnMain: () => void;
  onJoinRoom: (roomId: string) => void;
};

function toDraft(rooms: BreakoutRoom[]): BreakoutRoom[] {
  return rooms.map((r) => ({ ...r, assignments: [...(r.assignments ?? [])] }));
}

function payloadRooms(rooms: BreakoutRoom[]): RoomDraft[] {
  return rooms.map(({ id, name, assignments, open }) => ({
    id: id.startsWith("local_") ? undefined : id,
    name,
    assignments,
    open,
  }));
}

export function BreakoutPanel({
  config,
  people,
  busy = false,
  isHost = false,
  inBreakout = false,
  onSave,
  onOpen,
  onCloseAll,
  onCloseRoom,
  onAutoAssign,
  onBroadcast,
  onReturnMain,
  onJoinRoom,
}: Props) {
  const [draftRooms, setDraftRooms] = useState<BreakoutRoom[]>([]);
  const [durationMin, setDurationMin] = useState(0);
  const [allowReturn, setAllowReturn] = useState(true);
  const [broadcastDraft, setBroadcastDraft] = useState("");
  const [renameId, setRenameId] = useState("");

  useEffect(() => {
    if (!config) {
      setDraftRooms([]);
      return;
    }
    setDraftRooms(toDraft(config.rooms));
    setDurationMin(Math.max(0, Math.round((config.duration_sec || 0) / 60)));
    setAllowReturn(config.allow_return !== false);
  }, [config]);

  const assigned = useMemo(
    () => new Set(draftRooms.flatMap((r) => r.assignments)),
    [draftRooms],
  );
  const unassigned = useMemo(
    () => people.filter((p) => !assigned.has(p.id)),
    [assigned, people],
  );
  const open = config?.status === "open";
  const remaining = config?.seconds_remaining;

  function labelFor(id: string): string {
    return people.find((p) => p.id === id)?.label || id;
  }

  function addRoom() {
    setDraftRooms((prev) => [
      ...prev,
      {
        id: `local_${crypto.randomUUID().slice(0, 8)}`,
        name: `Room ${prev.length + 1}`,
        assignments: [],
        open: false,
      },
    ]);
  }

  function removeRoom(id: string) {
    setDraftRooms((prev) => prev.filter((r) => r.id !== id));
  }

  function moveTo(roomId: string, personId: string) {
    setDraftRooms((prev) =>
      prev.map((r) => ({
        ...r,
        assignments:
          r.id === roomId
            ? [...r.assignments.filter((a) => a !== personId), personId]
            : r.assignments.filter((a) => a !== personId),
      })),
    );
  }

  function unassign(personId: string) {
    setDraftRooms((prev) =>
      prev.map((r) => ({
        ...r,
        assignments: r.assignments.filter((a) => a !== personId),
      })),
    );
  }

  function renameRoom(id: string, name: string) {
    setDraftRooms((prev) => prev.map((r) => (r.id === id ? { ...r, name } : r)));
  }

  const durationSec = Math.max(0, durationMin) * 60;

  return (
    <div className="grid gap-3 px-3 pb-3 text-sm">
      {inBreakout ? (
        <div
          className="flex flex-wrap items-center gap-2 rounded-lg bg-ekd-gold/15 px-2.5 py-2 text-xs"
          role="status"
        >
          <span>You are in a breakout room</span>
          {remaining != null ? (
            <span className="tabular-nums opacity-80">{remaining}s left</span>
          ) : null}
          {isHost || config?.allow_return !== false ? (
            <button
              type="button"
              className="rounded border border-ekd-ivory/25 px-2 py-1 hover:bg-ekd-ivory/10 disabled:opacity-50"
              disabled={busy}
              onClick={onReturnMain}
            >
              Return to main session
            </button>
          ) : null}
        </div>
      ) : open && remaining != null ? (
        <p className="m-0 text-xs opacity-70">{remaining}s remaining</p>
      ) : null}

      {config?.broadcast ? (
        <p className="m-0 rounded-lg bg-ekd-gold/15 px-2.5 py-2 text-xs" role="status">
          Host message: {config.broadcast}
        </p>
      ) : null}

      {isHost ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label className="grid gap-1 text-xs">
              <span>Duration (min)</span>
              <input
                type="number"
                min={0}
                max={180}
                value={durationMin}
                disabled={busy || open}
                onChange={(e) => setDurationMin(Number(e.target.value) || 0)}
                className="w-16 rounded border border-ekd-ivory/20 bg-[#11141a] px-2 py-1"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={allowReturn}
                disabled={busy || open}
                onChange={(e) => setAllowReturn(e.target.checked)}
              />
              Allow return to main
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded border border-ekd-ivory/25 px-2.5 py-1.5 text-xs hover:bg-ekd-ivory/10 disabled:opacity-50"
              disabled={busy}
              onClick={addRoom}
            >
              Add room
            </button>
            <button
              type="button"
              className="rounded border border-ekd-ivory/25 px-2.5 py-1.5 text-xs hover:bg-ekd-ivory/10 disabled:opacity-50"
              disabled={busy || draftRooms.length === 0}
              onClick={() => onAutoAssign(payloadRooms(draftRooms), durationSec, allowReturn)}
            >
              Auto-assign
            </button>
            <button
              type="button"
              className="rounded border border-ekd-ivory/25 px-2.5 py-1.5 text-xs hover:bg-ekd-ivory/10 disabled:opacity-50"
              disabled={busy}
              onClick={() => onSave(payloadRooms(draftRooms), durationSec, allowReturn)}
            >
              Save
            </button>
            {open ? (
              <button
                type="button"
                className="rounded border border-ekd-gold/50 bg-ekd-gold/15 px-2.5 py-1.5 text-xs hover:bg-ekd-gold/25 disabled:opacity-50"
                disabled={busy}
                onClick={onCloseAll}
              >
                Close all rooms
              </button>
            ) : (
              <button
                type="button"
                className="rounded border border-ekd-gold/50 bg-ekd-gold/15 px-2.5 py-1.5 text-xs hover:bg-ekd-gold/25 disabled:opacity-50"
                disabled={busy || draftRooms.length === 0}
                onClick={() => onOpen(payloadRooms(draftRooms), durationSec, allowReturn)}
              >
                Open rooms
              </button>
            )}
          </div>

          <div>
            <strong className="text-xs">Unassigned</strong>
            {unassigned.length === 0 ? (
              <p className="m-0 mt-1 text-xs opacity-65">Everyone is assigned</p>
            ) : (
              <ul className="mt-1.5 grid list-none gap-1.5 p-0">
                {unassigned.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2 text-xs">
                    <span>{p.label}</span>
                    <select
                      aria-label="Assign to room"
                      disabled={busy}
                      className="max-w-[9rem] rounded border border-ekd-ivory/20 bg-[#11141a] px-1.5 py-0.5"
                      defaultValue=""
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v) moveTo(v, p.id);
                        e.target.value = "";
                      }}
                    >
                      <option value="">Assign…</option>
                      {draftRooms.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid gap-2">
            {draftRooms.map((r) => (
              <section
                key={r.id}
                className="rounded-lg border border-ekd-ivory/15 bg-ekd-ivory/[0.03] px-2.5 py-2"
              >
                <header className="flex items-center justify-between gap-2">
                  {renameId === r.id ? (
                    <input
                      className="w-full max-w-[12rem] rounded border border-ekd-ivory/20 bg-[#11141a] px-2 py-0.5 text-sm font-semibold"
                      value={r.name}
                      autoFocus
                      onChange={(e) => renameRoom(r.id, e.target.value)}
                      onBlur={() => setRenameId("")}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") setRenameId("");
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="border-0 bg-transparent p-0 text-start text-sm font-semibold text-inherit"
                      onClick={() => setRenameId(r.id)}
                    >
                      {r.name}
                    </button>
                  )}
                  <div className="flex flex-wrap gap-1.5">
                    {open && r.open ? (
                      <>
                        <button
                          type="button"
                          className="text-xs opacity-80 hover:opacity-100 disabled:opacity-40"
                          disabled={busy}
                          onClick={() => onJoinRoom(r.id)}
                        >
                          Join
                        </button>
                        <button
                          type="button"
                          className="text-xs opacity-80 hover:opacity-100 disabled:opacity-40"
                          disabled={busy}
                          onClick={() => onCloseRoom(r.id)}
                        >
                          Close
                        </button>
                      </>
                    ) : null}
                    {!open ? (
                      <button
                        type="button"
                        className="text-xs opacity-80 hover:opacity-100 disabled:opacity-40"
                        disabled={busy}
                        onClick={() => removeRoom(r.id)}
                      >
                        Delete
                      </button>
                    ) : null}
                  </div>
                </header>
                <ul className="mt-1.5 grid list-none gap-1 p-0">
                  {r.assignments.map((pid) => (
                    <li key={pid} className="flex items-center justify-between gap-2 text-xs">
                      <span>{labelFor(pid)}</span>
                      {!open ? (
                        <button
                          type="button"
                          className="text-xs opacity-80 hover:opacity-100"
                          onClick={() => unassign(pid)}
                        >
                          Remove
                        </button>
                      ) : null}
                    </li>
                  ))}
                  {r.assignments.length === 0 ? (
                    <li className="text-xs opacity-60">No one assigned</li>
                  ) : null}
                </ul>
              </section>
            ))}
          </div>

          {open ? (
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!broadcastDraft.trim()) return;
                onBroadcast(broadcastDraft.trim());
                setBroadcastDraft("");
              }}
            >
              <input
                type="text"
                value={broadcastDraft}
                onChange={(e) => setBroadcastDraft(e.target.value)}
                placeholder="Message all breakout rooms"
                disabled={busy}
                className="min-w-0 flex-1 rounded-lg border border-ekd-ivory/20 bg-[#11141a] px-2.5 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded border border-ekd-ivory/25 px-2.5 py-1.5 text-xs hover:bg-ekd-ivory/10 disabled:opacity-50"
                disabled={busy || !broadcastDraft.trim()}
              >
                Broadcast
              </button>
            </form>
          ) : null}
        </>
      ) : (
        <>
          <p className="m-0 text-xs opacity-70">
            {open
              ? "Breakout rooms are open. Wait for your host assignment or join when ready."
              : "The host has not opened breakout rooms yet."}
          </p>
          {open && !inBreakout && config?.my_breakout_room_id ? (
            <button
              type="button"
              className="rounded border border-ekd-gold/50 bg-ekd-gold/15 px-2.5 py-1.5 text-xs hover:bg-ekd-gold/25 disabled:opacity-50"
              disabled={busy}
              onClick={() => onJoinRoom(config.my_breakout_room_id!)}
            >
              Join my assigned room
            </button>
          ) : null}
        </>
      )}
    </div>
  );
}
