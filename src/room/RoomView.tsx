import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEventHandler,
  type ReactNode,
} from "react";
import { api, type BreakoutConfig, type JoinContext } from "../api";
import { BreakoutPanel } from "./BreakoutPanel";
import { ChatMessageText } from "./ChatMessageText";
import { EMOJI_CATEGORIES } from "./emoji";
import { calculateGalleryLayout } from "./galleryLayout";
import { useLiveRoom } from "./useLiveRoom";

type SidePanel = "none" | "people" | "chat" | "host" | "info" | "breakout";
type BreakoutRoomDraft = {
  id?: string;
  name: string;
  assignments: string[];
  open?: boolean;
};

function Btn({
  children,
  onClick,
  variant = "ghost",
  className = "",
  ...rest
}: {
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  variant?: "ghost" | "danger" | "primary";
  className?: string;
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles =
    variant === "danger"
      ? "bg-ekd-maroon text-ekd-ivory border border-ekd-ivory/55"
      : variant === "primary"
        ? "bg-ekd-gold text-ekd-charcoal"
        : "border border-ekd-ivory/25 text-ekd-ivory";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-[10px] px-3.5 py-2.5 text-sm font-semibold transition hover:-translate-y-px disabled:opacity-60 ${styles} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}

function avatarColor(label: string): string {
  let h = 0;
  for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return `hsl(${hue} 42% 42%)`;
}

function initials(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function formatTime(at: number): string {
  try {
    return new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export function RoomView({
  join,
  onLeave,
}: {
  join: JoinContext;
  onLeave: () => void;
}) {
  const room = useLiveRoom({
    meetingId: join.meetingId,
    mediaMode: join.mediaMode,
    mediaUrl: join.mediaUrl,
    roomToken: join.roomToken,
    displayName: join.displayName,
    participantId: join.participantId,
  });
  const [panel, setPanel] = useState<SidePanel>("none");
  const [participantQuery, setParticipantQuery] = useState("");
  const [inviteCopied, setInviteCopied] = useState(false);
  const [muteAllHint, setMuteAllHint] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const [claimKey, setClaimKey] = useState("");
  const [claimBusy, setClaimBusy] = useState(false);
  const [claimHint, setClaimHint] = useState<string | null>(null);
  const [lobbyEnabled, setLobbyEnabled] = useState(false);
  const [lockMeeting, setLockMeeting] = useState(false);
  const [allowUnmute, setAllowUnmute] = useState(true);
  const [allowVideo, setAllowVideo] = useState(true);
  const [allowChat, setAllowChat] = useState(true);
  const [breakout, setBreakout] = useState<BreakoutConfig | null>(null);
  const [breakoutBusy, setBreakoutBusy] = useState(false);
  const [breakoutHint, setBreakoutHint] = useState<string | null>(null);
  const [gallerySize, setGallerySize] = useState({ width: 0, height: 0 });
  const [galleryPage, setGalleryPage] = useState(0);
  const [diagnosticsError, setDiagnosticsError] = useState<string | null>(null);
  const galleryViewportRef = useRef<HTMLDivElement>(null);
  const lastBroadcastAt = useRef("");
  const activeBreakoutRef = useRef(room.activeBreakoutId);
  const switchBreakoutRef = useRef(room.switchBreakoutRoom);
  activeBreakoutRef.current = room.activeBreakoutId;
  switchBreakoutRef.current = room.switchBreakoutRoom;

  useEffect(() => {
    const viewport = galleryViewportRef.current;
    if (!viewport) return;

    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      setGallerySize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  const galleryLayout = useMemo(
    () => calculateGalleryLayout(room.tiles.length, gallerySize.width, gallerySize.height),
    [gallerySize.height, gallerySize.width, room.tiles.length],
  );
  const galleryPageCount = Math.max(1, Math.ceil(room.tiles.length / galleryLayout.pageSize));
  const currentGalleryPage = Math.min(galleryPage, galleryPageCount - 1);
  const visibleTiles = room.tiles.slice(
    currentGalleryPage * galleryLayout.pageSize,
    (currentGalleryPage + 1) * galleryLayout.pageSize,
  );

  useEffect(() => {
    setGalleryPage((page) => Math.min(page, galleryPageCount - 1));
  }, [galleryPageCount]);

  const filteredPeople = useMemo(() => {
    const q = participantQuery.trim().toLowerCase();
    if (!q) return room.tiles;
    return room.tiles.filter((t) => t.label.toLowerCase().includes(q));
  }, [participantQuery, room.tiles]);

  const breakoutPeople = useMemo(
    () =>
      room.tiles.map((t) => ({
        id: t.kind === "local" ? join.participantId || "local" : t.id,
        label: t.label,
      })),
    [join.participantId, room.tiles],
  );

  const showBreakoutHint = useCallback((msg: string) => {
    setBreakoutHint(msg);
    window.setTimeout(() => setBreakoutHint(null), 3500);
  }, []);

  const refreshBreakouts = useCallback(async () => {
    if (!join.meetingId || !join.participantId) return;
    try {
      const next = await api.getBreakouts(join.meetingId, join.participantId);
      setBreakout(next);
      if (next.broadcast_at && next.broadcast && next.broadcast_at !== lastBroadcastAt.current) {
        lastBroadcastAt.current = next.broadcast_at;
        showBreakoutHint(`Host message: ${next.broadcast}`);
      }
      const assigned = next.my_breakout_room_id || "";
      const active = activeBreakoutRef.current || "";
      if (next.status === "open" && assigned && assigned !== active) {
        const ok = await switchBreakoutRef.current(assigned);
        if (ok) showBreakoutHint("Moved to breakout room");
      } else if (active && (next.status !== "open" || !assigned || assigned !== active)) {
        const stillOpen = next.rooms.some((r) => r.id === active && r.open);
        if (next.status !== "open" || !stillOpen) {
          const ok = await switchBreakoutRef.current("");
          if (ok) showBreakoutHint("Returned to main session");
        } else if (!join.isHost && assigned !== active) {
          await switchBreakoutRef.current(assigned || "");
        }
      }
    } catch {
      /* soft-fail */
    }
  }, [join.isHost, join.meetingId, join.participantId, showBreakoutHint]);

  useEffect(() => {
    void refreshBreakouts();
    const id = window.setInterval(() => void refreshBreakouts(), 2000);
    return () => window.clearInterval(id);
  }, [refreshBreakouts]);

  useEffect(() => {
    const onDoc = () => setMoreOpen(false);
    document.addEventListener("click", onDoc);
    return () => document.removeEventListener("click", onDoc);
  }, []);

  function togglePanel(next: Exclude<SidePanel, "none">) {
    setPanel((prev) => (prev === next ? "none" : next));
    setMuteAllHint(null);
    setMoreOpen(false);
  }

  async function copyInvite() {
    const url = `https://connect.ekddigital.com/room?meeting=${encodeURIComponent(join.meetingId)}`;
    try {
      await navigator.clipboard.writeText(url);
      setInviteCopied(true);
      window.setTimeout(() => setInviteCopied(false), 2000);
    } catch {
      setInviteCopied(false);
    }
  }

  function muteAllSoft() {
    setMuteAllHint("Remote mute-all needs host media controls when live.");
    window.setTimeout(() => setMuteAllHint(null), 3500);
  }

  async function submitClaimHost() {
    if (!claimKey.trim()) return;
    setClaimBusy(true);
    setClaimHint(null);
    try {
      await api.claimHost(join.meetingId, claimKey.trim());
      setClaimHint("Host claimed — rejoin to refresh host tools.");
    } catch (e) {
      setClaimHint(e instanceof Error ? e.message : "Could not claim host.");
    } finally {
      setClaimBusy(false);
    }
  }

  async function saveBreakouts(
    rooms: BreakoutRoomDraft[],
    durationSec: number,
    allowReturn: boolean,
  ) {
    if (!join.isHost) return;
    setBreakoutBusy(true);
    try {
      setBreakout(
        await api.putBreakouts(join.meetingId, {
          rooms,
          duration_sec: durationSec,
          allow_return: allowReturn,
        }),
      );
    } catch {
      showBreakoutHint("Could not update breakout rooms.");
    } finally {
      setBreakoutBusy(false);
    }
  }

  async function openBreakouts(
    rooms: BreakoutRoomDraft[],
    durationSec: number,
    allowReturn: boolean,
  ) {
    if (!join.isHost) return;
    setBreakoutBusy(true);
    try {
      await api.putBreakouts(join.meetingId, {
        rooms,
        duration_sec: durationSec,
        allow_return: allowReturn,
      });
      setBreakout(await api.openBreakouts(join.meetingId, durationSec));
      await refreshBreakouts();
    } catch {
      showBreakoutHint("Could not open breakout rooms.");
    } finally {
      setBreakoutBusy(false);
    }
  }

  async function closeAllBreakouts() {
    if (!join.isHost) return;
    setBreakoutBusy(true);
    try {
      setBreakout(await api.closeBreakouts(join.meetingId));
      await room.switchBreakoutRoom("");
    } catch {
      showBreakoutHint("Could not close breakout rooms.");
    } finally {
      setBreakoutBusy(false);
    }
  }

  async function closeOneBreakout(roomId: string) {
    if (!join.isHost) return;
    setBreakoutBusy(true);
    try {
      setBreakout(await api.closeBreakouts(join.meetingId, roomId));
      if (room.activeBreakoutId === roomId) await room.switchBreakoutRoom("");
    } catch {
      showBreakoutHint("Could not close breakout room.");
    } finally {
      setBreakoutBusy(false);
    }
  }

  async function autoAssignBreakouts(
    rooms: BreakoutRoomDraft[],
    durationSec: number,
    allowReturn: boolean,
  ) {
    if (!join.isHost) return;
    setBreakoutBusy(true);
    try {
      await api.putBreakouts(join.meetingId, {
        rooms,
        duration_sec: durationSec,
        allow_return: allowReturn,
      });
      const ids = breakoutPeople.map((p) => p.id).filter((id) => id && id !== "local");
      setBreakout(await api.autoAssignBreakouts(join.meetingId, ids));
    } catch {
      showBreakoutHint("Could not auto-assign breakouts.");
    } finally {
      setBreakoutBusy(false);
    }
  }

  async function broadcastBreakouts(message: string) {
    if (!join.isHost) return;
    setBreakoutBusy(true);
    try {
      setBreakout(await api.broadcastBreakouts(join.meetingId, message));
    } catch {
      showBreakoutHint("Could not broadcast to breakouts.");
    } finally {
      setBreakoutBusy(false);
    }
  }

  async function joinBreakoutRoom(roomId: string) {
    setBreakoutBusy(true);
    try {
      const ok = await room.switchBreakoutRoom(roomId);
      showBreakoutHint(ok ? "Moved to breakout room" : "Could not join breakout room.");
    } finally {
      setBreakoutBusy(false);
    }
  }

  async function returnMainSession() {
    setBreakoutBusy(true);
    try {
      const ok = await room.switchBreakoutRoom("");
      showBreakoutHint(ok ? "Returned to main session" : "Could not return to main session.");
    } finally {
      setBreakoutBusy(false);
    }
  }

  const sidebarOpen = panel !== "none";

  async function exportDiagnostics() {
    try {
      const snapshot = await room.captureDiagnostics();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const timestamp = new Date().toISOString().replaceAll(":", "-");
      link.download = `ekd-connect-network-diagnostics-${timestamp}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDiagnosticsError(null);
    } catch (error) {
      setDiagnosticsError(
        error instanceof Error ? error.message : "Could not collect network diagnostics.",
      );
    }
  }

  return (
    <div className="grid h-dvh max-h-dvh min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-room-bg text-ekd-ivory">
      <div className="flex flex-wrap items-center gap-3 border-b border-ekd-ivory/10 bg-room-surface px-5 py-3">
        <img
          src="/logo-small.webp"
          alt=""
          width={32}
          height={32}
          className="shrink-0 rounded-md bg-white/95 object-contain p-0.5"
        />
        <strong>EKD Connect</strong>
        <span className="inline-flex max-w-[min(100%,28rem)] items-center gap-1.5 rounded-full bg-room-elevated px-2.5 py-1 text-sm">
          <span
            className={`size-2 shrink-0 rounded-full ${room.live ? "bg-ekd-light-gold" : "bg-ekd-maroon/80"}`}
            aria-hidden
          />
          <span className="truncate">{room.status}</span>
        </span>
        <span className="ml-auto opacity-75">{join.meetingId}</span>
      </div>

      <div
        className={`relative grid min-h-0 overflow-hidden ${
          sidebarOpen ? "md:grid-cols-[minmax(0,1fr)_minmax(260px,22rem)]" : "grid-cols-1"
        }`}
      >
        <div className="flex min-h-0 flex-col overflow-hidden p-2">
          {diagnosticsError ? (
            <p
              className="mb-3 rounded-md border border-amber-700/50 bg-amber-950/70 px-3 py-2 text-sm text-amber-100"
              role="alert"
            >
              {diagnosticsError}
            </p>
          ) : null}
          {room.mediaPending || room.cameraPreviewError || room.microphoneError ? (
            <div className="mb-3 rounded-md border border-amber-700/50 bg-amber-950/70 px-3 py-2 text-sm text-amber-100">
              {room.mediaPending ? (
                <p className="m-0" role="status">
                  {room.status.startsWith("Could not") ||
                  room.status.startsWith("WebRTC") ||
                  room.status.startsWith("Media server rejected")
                    ? room.status
                    : "Could not connect to media. Local preview and controls remain available — leave and rejoin to retry."}
                </p>
              ) : null}
              {room.cameraPreviewError ? (
                <p className="m-0 mt-1 text-xs text-amber-200/80" role="alert">
                  {room.cameraPreviewError}
                </p>
              ) : null}
              {room.microphoneError ? (
                <p className="m-0 mt-1 text-xs text-amber-200/80" role="alert">
                  {room.microphoneError}
                </p>
              ) : null}
            </div>
          ) : null}
          <div
            ref={galleryViewportRef}
            className="grid min-h-0 flex-1 place-content-center place-items-center gap-3 overflow-hidden"
            style={{
              gridTemplateColumns: `repeat(${galleryLayout.columns}, ${galleryLayout.tileWidth}px)`,
              gridAutoRows: `${galleryLayout.tileHeight}px`,
            }}
          >
            {visibleTiles.map((tile) => (
              <div
                key={tile.id}
                className="relative h-full w-full place-self-center overflow-hidden rounded-[10px] border border-ekd-ivory/15 bg-room-elevated"
              >
                {tile.kind === "local" ? (
                  <video
                    ref={room.bindLocalVideo}
                    className={`h-full w-full object-cover ${tile.cameraOff ? "hidden" : ""}`}
                    autoPlay
                    playsInline
                    muted
                  />
                ) : (
                  <video
                    ref={(el) => room.bindRemoteVideo(tile.id, el)}
                    className={`h-full w-full ${tile.sharingScreen ? "object-contain" : "object-cover"} ${tile.cameraOff ? "hidden" : ""}`}
                    autoPlay
                    playsInline
                  />
                )}
                {tile.cameraOff ? (
                  <div className="grid h-full place-items-center">
                    <span
                      className="grid place-items-center rounded-full font-bold text-white"
                      style={{
                        background: avatarColor(tile.label),
                        width: galleryLayout.tileHeight * 0.5,
                        height: galleryLayout.tileHeight * 0.5,
                        fontSize: galleryLayout.tileHeight * 0.2,
                      }}
                    >
                      {initials(tile.label)}
                    </span>
                  </div>
                ) : null}
                <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/45 px-3 py-1.5 text-center"
                  style={{ fontSize: Math.min(20, Math.max(12, galleryLayout.tileHeight * 0.05)) }}
                >
                  <span className="min-w-0 max-w-[75%] truncate text-center">{tile.label}</span>
                  {tile.muted ? <span className="opacity-70">Muted</span> : null}
                  {tile.handUp ? <span aria-label="Hand raised">✋</span> : null}
                </div>
              </div>
            ))}
          </div>
          {galleryPageCount > 1 ? (
            <nav className="flex shrink-0 items-center justify-center gap-3 pt-3" aria-label="Gallery pages">
              <Btn
                className="px-3 py-1.5"
                disabled={currentGalleryPage === 0}
                onClick={() => setGalleryPage((page) => Math.max(0, page - 1))}
                aria-label="Previous gallery page"
              >
                Previous
              </Btn>
              <span className="text-sm opacity-80" aria-live="polite">
                {currentGalleryPage * galleryLayout.pageSize + 1}–
                {Math.min((currentGalleryPage + 1) * galleryLayout.pageSize, room.tiles.length)} of{" "}
                {room.tiles.length}
              </span>
              <Btn
                className="px-3 py-1.5"
                disabled={currentGalleryPage >= galleryPageCount - 1}
                onClick={() => setGalleryPage((page) => Math.min(galleryPageCount - 1, page + 1))}
                aria-label="Next gallery page"
              >
                Next
              </Btn>
            </nav>
          ) : null}
        </div>

        {panel === "people" ? (
          <aside
            className="z-20 flex min-h-0 flex-col border-t border-ekd-ivory/10 bg-room-surface md:border-t-0 md:border-s md:border-ekd-ivory/10"
            aria-label="Participants"
          >
            <div className="flex items-center justify-between border-b border-ekd-ivory/10 px-3 py-2">
              <h2 className="m-0 text-sm font-semibold">Participants ({room.tiles.length})</h2>
              <button
                type="button"
                className="text-lg leading-none opacity-70 hover:opacity-100"
                aria-label="Close participants"
                onClick={() => setPanel("none")}
              >
                ×
              </button>
            </div>
            <label className="block px-3 pt-2">
              <span className="sr-only">Find a participant</span>
              <input
                type="search"
                className="w-full rounded-md border border-ekd-ivory/20 bg-room-elevated px-3 py-2 text-sm text-ekd-ivory"
                value={participantQuery}
                onChange={(e) => setParticipantQuery(e.target.value)}
                placeholder="Find a participant"
              />
            </label>
            {join.isHost ? (
              <div className="border-b border-ekd-ivory/10 px-3 py-2">
                <strong className="text-sm">Waiting to Join</strong>
                <p className="m-0 mt-1 text-xs opacity-70">Waiting room · Lobby {lobbyEnabled ? "on" : "off"}</p>
              </div>
            ) : null}
            <ul className="m-0 min-h-0 flex-1 list-none space-y-1 overflow-y-auto p-2">
              {filteredPeople.length === 0 ? (
                <li className="px-2 py-3 text-sm opacity-60">No matches.</li>
              ) : (
                filteredPeople.map((p) => (
                  <li
                    key={p.id}
                    className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-ekd-ivory/5"
                  >
                    <span
                      className="grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold text-white"
                      style={{ background: avatarColor(p.label) }}
                      aria-hidden
                    >
                      {initials(p.label)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm">
                        {p.label}
                        {p.kind === "local" ? " (Me)" : ""}
                        {join.isHost && p.kind === "local" ? " (Host)" : ""}
                      </div>
                      {p.handUp ? <div className="text-xs opacity-65">Hand raised</div> : null}
                    </div>
                    <span className="inline-flex gap-1 text-xs opacity-85" aria-hidden>
                      <span className={p.muted ? "opacity-35 line-through" : ""}>🎤</span>
                      <span className={p.cameraOff ? "opacity-35 line-through" : ""}>📷</span>
                    </span>
                  </li>
                ))
              )}
            </ul>
            {muteAllHint ? (
              <p className="m-0 border-t border-ekd-ivory/10 px-3 py-2 text-xs opacity-75">
                {muteAllHint}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-2 border-t border-ekd-ivory/10 p-3">
              <button
                type="button"
                className="rounded-md border border-ekd-ivory/20 bg-room-elevated px-2 py-2 text-sm font-semibold"
                onClick={() => void copyInvite()}
              >
                {inviteCopied ? "Copied" : "Invite"}
              </button>
              {join.isHost ? (
                <button
                  type="button"
                  className="rounded-md border border-ekd-ivory/20 bg-room-elevated px-2 py-2 text-sm font-semibold"
                  onClick={muteAllSoft}
                >
                  Mute all
                </button>
              ) : (
                <button
                  type="button"
                  className="rounded-md border border-ekd-ivory/20 bg-room-elevated px-2 py-2 text-sm font-semibold"
                  onClick={() => void room.toggleMute()}
                >
                  {room.muted ? "Unmute me" : "Mute me"}
                </button>
              )}
            </div>
          </aside>
        ) : null}

        {panel === "chat" ? (
          <aside
            className="z-20 flex min-h-0 flex-col border-t border-ekd-ivory/10 bg-room-surface md:border-t-0 md:border-s md:border-ekd-ivory/10"
            aria-label="Chat"
          >
            <div className="flex items-center justify-between border-b border-ekd-ivory/10 px-3 py-2">
              <h2 className="m-0 text-sm font-semibold">Chat</h2>
              <button
                type="button"
                className="text-lg leading-none opacity-70 hover:opacity-100"
                aria-label="Close chat"
                onClick={() => setPanel("none")}
              >
                ×
              </button>
            </div>
            {room.mediaPending ? (
              <p className="px-3 py-2 text-sm opacity-70">
                Messages stay on this device until media is connected.
              </p>
            ) : null}
            <ul className="m-0 min-h-0 flex-1 list-none space-y-3 overflow-y-auto p-3">
              {room.chatMessages.length === 0 ? (
                <li className="opacity-60">No messages yet.</li>
              ) : (
                room.chatMessages.map((m) => (
                  <li
                    key={m.id}
                    id={`chat-${m.id}`}
                    className={`relative space-y-1 ${m.replyTo ? "ms-3 border-s border-ekd-gold/35 ps-3" : ""}`}
                  >
                    {m.replyTo ? (
                      <span
                        className="absolute -start-px top-0 h-3 w-3 -translate-x-full rounded-bl-md border-b border-s border-ekd-gold/35"
                        aria-hidden
                      />
                    ) : null}
                    <div className="flex items-baseline gap-2">
                      <span
                        className="grid size-6 shrink-0 place-items-center rounded-full text-[0.65rem] font-bold text-white"
                        style={{ background: avatarColor(m.name) }}
                        aria-hidden
                      >
                        {initials(m.name)}
                      </span>
                      <strong className="text-ekd-light-gold">{m.name}</strong>
                      <time className="text-xs opacity-50">{formatTime(m.at)}</time>
                      <button
                        type="button"
                        className="ms-auto text-xs font-semibold text-ekd-gold hover:underline"
                        onClick={() => room.startReply(m)}
                      >
                        Reply
                      </button>
                    </div>
                    {m.replyTo ? (
                      <button
                        type="button"
                        className="block w-full rounded-md border border-ekd-ivory/10 border-s-[3px] border-s-ekd-gold bg-ekd-ivory/5 px-2.5 py-1.5 text-start text-xs hover:bg-ekd-ivory/10"
                        onClick={() =>
                          document
                            .getElementById(`chat-${m.replyTo?.id}`)
                            ?.scrollIntoView({ behavior: "smooth", block: "nearest" })
                        }
                      >
                        <div className="font-semibold text-ekd-gold/90">
                          Replying to {m.replyTo.name}
                        </div>
                        <div className="truncate opacity-75">{m.replyTo.text}</div>
                      </button>
                    ) : null}
                    <div className="whitespace-pre-wrap break-words text-sm leading-snug">
                      <ChatMessageText text={m.text} />
                    </div>
                  </li>
                ))
              )}
            </ul>
            <div className="shrink-0 border-t border-ekd-ivory/10 p-2">
              {room.chatReplyTo ? (
                <div className="mb-2 flex items-start gap-2 rounded-md border border-ekd-ivory/10 border-s-[3px] border-s-ekd-gold bg-ekd-ivory/5 px-2 py-1.5 text-xs">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">Replying to {room.chatReplyTo.name}</div>
                    <div className="truncate opacity-70">{room.chatReplyTo.text}</div>
                  </div>
                  <button
                    type="button"
                    className="text-sm opacity-70 hover:opacity-100"
                    aria-label="Cancel reply"
                    onClick={() => room.cancelReply()}
                  >
                    ×
                  </button>
                </div>
              ) : null}
              {room.emojiOpen ? (
                <div className="mb-2 overflow-hidden rounded-md border border-ekd-ivory/15 bg-room-elevated">
                  <div className="flex gap-1 overflow-x-auto border-b border-ekd-ivory/10 p-1.5">
                    {EMOJI_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        title={cat.id}
                        className={`rounded px-1.5 py-1 text-base ${
                          room.emojiCategory === cat.id ? "bg-ekd-ivory/15" : ""
                        }`}
                        onClick={() => room.setEmojiCategory(cat.id)}
                      >
                        {cat.icon}
                      </button>
                    ))}
                  </div>
                  <div className="grid max-h-40 grid-cols-8 gap-0.5 overflow-y-auto p-1.5">
                    {(EMOJI_CATEGORIES.find((c) => c.id === room.emojiCategory)?.emojis ?? []).map(
                      (e) => (
                        <button
                          key={`${room.emojiCategory}-${e}`}
                          type="button"
                          className="rounded p-1 text-lg hover:bg-ekd-ivory/10"
                          onClick={() => room.insertEmoji(e)}
                        >
                          {e}
                        </button>
                      ),
                    )}
                  </div>
                </div>
              ) : null}
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  void room.sendChat();
                }}
              >
                <button
                  type="button"
                  className={`rounded-md border px-2 text-lg ${
                    room.emojiOpen
                      ? "border-ekd-gold bg-ekd-ivory/10"
                      : "border-ekd-ivory/20 bg-room-elevated"
                  }`}
                  aria-label="Emoji picker"
                  aria-pressed={room.emojiOpen}
                  onClick={() => room.setEmojiOpen((v) => !v)}
                >
                  😀
                </button>
                <input
                  className="min-w-0 flex-1 rounded-md border border-ekd-ivory/20 bg-room-elevated px-3 py-2 text-ekd-ivory"
                  value={room.chatDraft}
                  onChange={(e) => room.setChatDraft(e.target.value)}
                  placeholder={room.chatReplyTo ? "Write a reply…" : "Message everyone"}
                  aria-label="Chat message"
                  disabled={!allowChat}
                />
                <Btn variant="primary" type="submit" disabled={!allowChat}>
                  Send
                </Btn>
              </form>
            </div>
          </aside>
        ) : null}

        {panel === "host" ? (
          <aside
            className="z-20 flex min-h-0 flex-col border-t border-ekd-ivory/10 bg-room-surface md:border-t-0 md:border-s md:border-ekd-ivory/10"
            aria-label="Host tools"
          >
            <div className="flex items-center justify-between border-b border-ekd-ivory/10 px-3 py-2">
              <h2 className="m-0 text-sm font-semibold">Host tools</h2>
              <button
                type="button"
                className="text-lg leading-none opacity-70 hover:opacity-100"
                aria-label="Close host tools"
                onClick={() => setPanel("none")}
              >
                ×
              </button>
            </div>
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-sm">
              {!join.isHost ? (
                <p className="m-0 text-xs opacity-70">
                  Sign in as the meeting host, or claim host with your host key under Meeting info.
                </p>
              ) : null}
              <label className="flex items-center justify-between gap-3">
                <span>Waiting room</span>
                <input
                  type="checkbox"
                  checked={lobbyEnabled}
                  disabled={!join.isHost}
                  onChange={(e) => setLobbyEnabled(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between gap-3">
                <span>Lock meeting</span>
                <input
                  type="checkbox"
                  checked={lockMeeting}
                  disabled={!join.isHost}
                  onChange={(e) => setLockMeeting(e.target.checked)}
                />
              </label>
              <div className="rounded-md border border-ekd-ivory/10 bg-room-elevated/60 p-3">
                <div className="mb-2 flex items-center justify-between">
                  <strong>Participant permissions</strong>
                  <button
                    type="button"
                    className="text-xs text-ekd-gold hover:underline"
                    disabled={!join.isHost}
                    onClick={() => {
                      setAllowUnmute(false);
                      setAllowVideo(false);
                      setAllowChat(false);
                    }}
                  >
                    Turn all off
                  </button>
                </div>
                <label className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                  <span>Allow unmute</span>
                  <input
                    type="checkbox"
                    checked={allowUnmute}
                    disabled={!join.isHost}
                    onChange={(e) => setAllowUnmute(e.target.checked)}
                  />
                </label>
                <label className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                  <span>Allow video</span>
                  <input
                    type="checkbox"
                    checked={allowVideo}
                    disabled={!join.isHost}
                    onChange={(e) => setAllowVideo(e.target.checked)}
                  />
                </label>
                <label className="flex items-center justify-between gap-3 text-xs">
                  <span>Allow chat</span>
                  <input
                    type="checkbox"
                    checked={allowChat}
                    disabled={!join.isHost}
                    onChange={(e) => setAllowChat(e.target.checked)}
                  />
                </label>
              </div>
              <button
                type="button"
                className="w-full rounded-md border border-ekd-ivory/20 bg-room-elevated px-3 py-2 text-sm font-semibold"
                disabled={!join.isHost}
                onClick={muteAllSoft}
              >
                Mute all
              </button>
              {muteAllHint ? <p className="m-0 text-xs opacity-75">{muteAllHint}</p> : null}
            </div>
          </aside>
        ) : null}

        {panel === "info" ? (
          <aside
            className="z-20 flex min-h-0 flex-col border-t border-ekd-ivory/10 bg-room-surface md:border-t-0 md:border-s md:border-ekd-ivory/10"
            aria-label="Meeting info"
          >
            <div className="flex items-center justify-between border-b border-ekd-ivory/10 px-3 py-2">
              <h2 className="m-0 text-sm font-semibold">Meeting info</h2>
              <button
                type="button"
                className="text-lg leading-none opacity-70 hover:opacity-100"
                aria-label="Close meeting info"
                onClick={() => setPanel("none")}
              >
                ×
              </button>
            </div>
            <dl className="m-0 min-h-0 flex-1 space-y-3 overflow-y-auto p-3 text-sm">
              <div>
                <dt className="text-xs opacity-60">Meeting ID</dt>
                <dd className="m-0 font-mono">{join.meetingId}</dd>
              </div>
              <div>
                <dt className="text-xs opacity-60">You</dt>
                <dd className="m-0">{join.displayName}</dd>
              </div>
              <div>
                <dt className="text-xs opacity-60">Participant ID</dt>
                <dd className="m-0 break-all font-mono text-xs">{join.participantId}</dd>
              </div>
              {join.passcode ? (
                <div>
                  <dt className="text-xs opacity-60">Passcode</dt>
                  <dd className="m-0 font-mono">{join.passcode}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs opacity-60">Invite</dt>
                <dd className="m-0 break-all text-xs opacity-90">
                  https://connect.ekddigital.com/j/{join.meetingId}
                </dd>
              </div>
            </dl>
            {!join.isHost ? (
              <div className="space-y-2 border-t border-ekd-ivory/10 p-3">
                <p className="m-0 text-xs opacity-70">Claim host with the host key from your invitation.</p>
                <input
                  type="password"
                  className="w-full rounded-md border border-ekd-ivory/20 bg-room-elevated px-3 py-2 text-sm"
                  placeholder="Host key"
                  value={claimKey}
                  onChange={(e) => setClaimKey(e.target.value)}
                  autoComplete="off"
                />
                <button
                  type="button"
                  className="w-full rounded-md border border-ekd-ivory/20 bg-room-elevated px-3 py-2 text-sm font-semibold"
                  disabled={claimBusy || !claimKey.trim()}
                  onClick={() => void submitClaimHost()}
                >
                  {claimBusy ? "Claiming…" : "Claim host"}
                </button>
                {claimHint ? <p className="m-0 text-xs opacity-75">{claimHint}</p> : null}
              </div>
            ) : null}
            <div className="border-t border-ekd-ivory/10 p-3">
              <button
                type="button"
                className="w-full rounded-md border border-ekd-ivory/20 bg-room-elevated px-3 py-2 text-sm font-semibold"
                onClick={() => void copyInvite()}
              >
                {inviteCopied ? "Copied" : "Copy invite link"}
              </button>
            </div>
          </aside>
        ) : null}

        {panel === "breakout" ? (
          <aside
            className="z-20 flex min-h-0 flex-col border-t border-ekd-ivory/10 bg-room-surface md:border-t-0 md:border-s md:border-ekd-ivory/10"
            aria-label="Breakout rooms"
          >
            <div className="flex items-center justify-between border-b border-ekd-ivory/10 px-3 py-2">
              <h2 className="m-0 text-sm font-semibold">Breakout rooms</h2>
              <button
                type="button"
                className="text-lg leading-none opacity-70 hover:opacity-100"
                aria-label="Close breakout rooms"
                onClick={() => setPanel("none")}
              >
                ×
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <BreakoutPanel
                config={breakout}
                people={breakoutPeople}
                busy={breakoutBusy}
                isHost={!!join.isHost}
                inBreakout={!!room.activeBreakoutId}
                onSave={(rooms, durationSec, allowReturn) =>
                  void saveBreakouts(rooms, durationSec, allowReturn)
                }
                onOpen={(rooms, durationSec, allowReturn) =>
                  void openBreakouts(rooms, durationSec, allowReturn)
                }
                onCloseAll={() => void closeAllBreakouts()}
                onCloseRoom={(roomId) => void closeOneBreakout(roomId)}
                onAutoAssign={(rooms, durationSec, allowReturn) =>
                  void autoAssignBreakouts(rooms, durationSec, allowReturn)
                }
                onBroadcast={(message) => void broadcastBreakouts(message)}
                onReturnMain={() => void returnMainSession()}
                onJoinRoom={(roomId) => void joinBreakoutRoom(roomId)}
              />
            </div>
            {breakoutHint ? (
              <p className="m-0 border-t border-ekd-ivory/10 px-3 py-2 text-xs opacity-80">{breakoutHint}</p>
            ) : null}
          </aside>
        ) : null}
      </div>

      <div
        className="relative flex flex-wrap items-center justify-center gap-2 border-t border-ekd-ivory/10 bg-room-surface px-4 py-3 pb-5"
        role="toolbar"
        aria-label="Meeting controls"
      >
        <Btn
          variant="ghost"
          aria-pressed={room.muted}
          disabled={!allowUnmute && !room.muted}
          onClick={() => void room.toggleMute()}
        >
          <span aria-hidden>{room.muted ? "🔇" : "🎤"}</span>
          {room.muted ? "Unmute" : "Mute"}
        </Btn>
        <Btn
          variant="ghost"
          aria-pressed={room.cameraOff}
          disabled={!allowVideo && !room.cameraOff}
          onClick={() => void room.toggleCamera()}
        >
          <span aria-hidden>{room.cameraOff ? "📷̸" : "📷"}</span>
          {room.cameraOff ? "Camera on" : "Camera off"}
        </Btn>
        <Btn variant="ghost" aria-pressed={room.handUp} onClick={() => void room.toggleHand()}>
          <span aria-hidden>✋</span>
          {room.handUp ? "Lower hand" : "Raise hand"}
        </Btn>
        <Btn
          variant="ghost"
          aria-pressed={room.sharing}
          onClick={() => void room.toggleShare()}
          disabled={!room.live}
          title={room.live ? undefined : "Connect media to share"}
        >
          <span aria-hidden>⬆</span>
          {room.sharing ? "Stop share" : "Share"}
        </Btn>
        <Btn
          variant="ghost"
          aria-pressed={panel === "people"}
          onClick={() => togglePanel("people")}
        >
          <span aria-hidden>👥</span>
          Participants
          <span className="rounded-full bg-ekd-ivory/15 px-1.5 text-xs">{room.tiles.length}</span>
        </Btn>
        <Btn variant="ghost" aria-pressed={panel === "chat"} onClick={() => togglePanel("chat")}>
          <span aria-hidden>💬</span>
          Chat
        </Btn>
        <Btn
          variant="ghost"
          aria-pressed={panel === "host"}
          onClick={() => togglePanel("host")}
        >
          <span aria-hidden>🛡</span>
          Host tools
        </Btn>
        <div className="relative">
          <Btn
            variant="ghost"
            aria-pressed={moreOpen || panel === "info" || panel === "breakout"}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={(e) => {
              e.stopPropagation();
              setMoreOpen((v) => !v);
            }}
          >
            <span aria-hidden>⋯</span>
            More
          </Btn>
          {moreOpen ? (
            <div
              role="menu"
              className="absolute bottom-[calc(100%+0.4rem)] end-0 z-30 min-w-[12rem] overflow-hidden rounded-md border border-ekd-ivory/15 bg-room-elevated shadow-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-start text-sm hover:bg-ekd-ivory/10"
                onClick={() => {
                  setMoreOpen(false);
                  togglePanel("info");
                }}
              >
                Meeting info
              </button>
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-start text-sm hover:bg-ekd-ivory/10"
                onClick={() => {
                  setMoreOpen(false);
                  togglePanel("breakout");
                }}
              >
                Breakout rooms
              </button>
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-start text-sm hover:bg-ekd-ivory/10"
                onClick={() => {
                  setMoreOpen(false);
                  togglePanel("host");
                }}
              >
                Host tools
              </button>
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-start text-sm hover:bg-ekd-ivory/10"
                onClick={() => {
                  setMoreOpen(false);
                  void copyInvite();
                }}
              >
                {inviteCopied ? "Invite copied" : "Copy invite"}
              </button>
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-start text-sm hover:bg-ekd-ivory/10"
                onClick={() => {
                  setMoreOpen(false);
                  void exportDiagnostics();
                }}
              >
                Export network diagnostics
              </button>
              <button
                type="button"
                role="menuitem"
                className="block w-full px-3 py-2 text-start text-sm opacity-50"
                disabled
              >
                Recording (soon)
              </button>
            </div>
          ) : null}
        </div>
        <Btn
          variant="danger"
          onClick={() => {
            room.leave();
            onLeave();
          }}
        >
          Leave
        </Btn>
      </div>
    </div>
  );
}
