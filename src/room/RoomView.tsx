import { useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import type { JoinContext } from "../api";
import { EMOJI_CATEGORIES } from "./emoji";
import { useLiveRoom } from "./useLiveRoom";

type SidePanel = "none" | "people" | "chat";

function Btn({
  children,
  onClick,
  variant = "ghost",
  ...rest
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: "ghost" | "danger" | "primary";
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
      className={`inline-flex items-center justify-center rounded-[10px] px-4 py-2.5 font-semibold transition hover:-translate-y-px disabled:opacity-60 ${styles}`}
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

export function RoomView({
  join,
  onLeave,
}: {
  join: JoinContext;
  onLeave: () => void;
}) {
  const room = useLiveRoom({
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

  const filteredPeople = useMemo(() => {
    const q = participantQuery.trim().toLowerCase();
    if (!q) return room.tiles;
    return room.tiles.filter((t) => t.label.toLowerCase().includes(q));
  }, [participantQuery, room.tiles]);

  function togglePanel(next: Exclude<SidePanel, "none">) {
    setPanel((prev) => (prev === next ? "none" : next));
    setMuteAllHint(null);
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

  const sidebarOpen = panel !== "none";

  return (
    <div className="grid h-dvh max-h-dvh min-h-0 grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden bg-room-bg text-ekd-ivory">
      <div className="flex flex-wrap items-center gap-3 border-b border-ekd-ivory/10 bg-room-surface px-5 py-3">
        <img
          src="/ekd-connect.png"
          alt=""
          width={32}
          height={32}
          className="shrink-0 rounded-md bg-white/95 object-contain p-0.5"
        />
        <strong>EKD Connect</strong>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-room-elevated px-2.5 py-1 text-sm">
          <span
            className={`size-2 rounded-full ${room.live ? "bg-ekd-light-gold" : "bg-ekd-maroon/80"}`}
            aria-hidden
          />
          {room.status}
        </span>
        <span className="ml-auto opacity-75">{join.meetingId}</span>
      </div>

      <div
        className={`relative isolate grid min-h-0 overflow-hidden ${
          sidebarOpen
            ? "grid-cols-[minmax(0,1fr)_minmax(240px,min(20rem,100%))] max-[900px]:grid-cols-1 max-[900px]:grid-rows-[minmax(0,1fr)_minmax(12rem,42%)]"
            : "grid-cols-1"
        }`}
      >
        <div className="relative z-0 min-h-0 overflow-auto p-4">
          {room.mediaPending ? (
            <div
              className="mb-3 rounded-md border border-amber-700/50 bg-amber-950/70 px-3 py-2 text-sm text-amber-100"
              role="status"
            >
              Could not connect to media. Local preview and controls remain available — leave and
              rejoin to retry.
            </div>
          ) : null}
          <div className="grid content-start gap-3 sm:grid-cols-2">
            {room.tiles.map((tile) => (
              <div
                key={tile.id}
                className="relative aspect-video overflow-hidden rounded-[10px] border border-ekd-ivory/15 bg-room-elevated"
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
                    className={`h-full w-full object-cover ${tile.cameraOff ? "hidden" : ""}`}
                    autoPlay
                    playsInline
                  />
                )}
                {tile.cameraOff ? (
                  <div className="grid h-full place-items-center text-lg font-semibold opacity-80">
                    {tile.label}
                  </div>
                ) : null}
                <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 bg-black/45 px-3 py-1.5 text-sm">
                  <span className="truncate">{tile.label}</span>
                  {tile.muted ? <span className="opacity-70">Muted</span> : null}
                  {tile.handUp ? <span aria-label="Hand raised">✋</span> : null}
                </div>
              </div>
            ))}
          </div>
        </div>

        {panel === "people" ? (
          <aside
            className="relative z-30 flex min-h-0 flex-col overflow-hidden border-s border-ekd-ivory/10 bg-room-surface max-[900px]:max-h-[42dvh] max-[900px]:border-s-0 max-[900px]:border-t"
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
                <p className="m-0 mt-1 text-xs opacity-70">Waiting room · Lobby off</p>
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
            className="relative z-30 flex min-h-0 flex-col overflow-hidden border-s border-ekd-ivory/10 bg-room-surface max-[900px]:max-h-[42dvh] max-[900px]:border-s-0 max-[900px]:border-t"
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
                  <li key={m.id} id={`chat-${m.id}`} className="space-y-1">
                    <div className="flex items-baseline gap-2">
                      <strong className="text-ekd-light-gold">{m.name}</strong>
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
                        className="block w-full rounded-md border-s-2 border-ekd-gold bg-ekd-ivory/5 px-2 py-1 text-start text-xs opacity-80"
                        onClick={() =>
                          document
                            .getElementById(`chat-${m.replyTo?.id}`)
                            ?.scrollIntoView({ behavior: "smooth", block: "nearest" })
                        }
                      >
                        <div className="font-semibold">{m.replyTo.name}</div>
                        <div className="truncate">{m.replyTo.text}</div>
                      </button>
                    ) : null}
                    <div className="text-sm">{m.text}</div>
                  </li>
                ))
              )}
            </ul>
            <div className="shrink-0 border-t border-ekd-ivory/10 p-2">
              {room.chatReplyTo ? (
                <div className="mb-2 flex items-start gap-2 rounded-md border-s-2 border-ekd-gold bg-ekd-ivory/5 px-2 py-1.5 text-xs">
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
                />
                <Btn variant="primary" type="submit">
                  Send
                </Btn>
              </form>
            </div>
          </aside>
        ) : null}
      </div>

      <div
        className="flex flex-wrap justify-center gap-2 border-t border-ekd-ivory/10 bg-room-surface px-5 py-4 pb-6"
        role="toolbar"
        aria-label="Meeting controls"
      >
        <Btn variant="ghost" aria-pressed={room.muted} onClick={() => void room.toggleMute()}>
          {room.muted ? "Unmute" : "Mute"}
        </Btn>
        <Btn
          variant="ghost"
          aria-pressed={room.cameraOff}
          onClick={() => void room.toggleCamera()}
        >
          {room.cameraOff ? "Camera on" : "Camera off"}
        </Btn>
        <Btn variant="ghost" aria-pressed={room.handUp} onClick={() => void room.toggleHand()}>
          {room.handUp ? "Lower hand" : "Raise hand"}
        </Btn>
        <Btn
          variant="ghost"
          aria-pressed={panel === "people"}
          onClick={() => togglePanel("people")}
        >
          Participants
        </Btn>
        <Btn variant="ghost" aria-pressed={panel === "chat"} onClick={() => togglePanel("chat")}>
          Chat
        </Btn>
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
