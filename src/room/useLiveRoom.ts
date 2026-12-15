import { useCallback, useEffect, useRef, useState } from "react";
import {
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";
import { api } from "../api";
import {
  decodeWire,
  encodeWire,
  type ChatMessage,
  type ChatReplyTo,
  type RoomWire,
} from "./protocol";

export type LiveTile = {
  id: string;
  label: string;
  kind: "local" | "remote";
  muted: boolean;
  cameraOff: boolean;
  handUp: boolean;
};

type Options = {
  meetingId?: string;
  mediaMode?: string;
  mediaUrl?: string;
  roomToken?: string;
  displayName: string;
  participantId: string;
  preferMuted?: boolean;
  preferCameraOff?: boolean;
};

function normalizeMediaUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

function mediaErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  const lower = raw.toLowerCase();
  if (lower.includes("not supported") || lower.includes("webrtc")) {
    return "WebRTC unavailable in this window. Update WebView2 / Windows, then rejoin.";
  }
  if (lower.includes("401") || lower.includes("unauthorized") || lower.includes("permission")) {
    return "Media auth failed. Rejoin to refresh the LiveKit token (check LIVEKIT_* on API).";
  }
  if (lower.includes("timeout") || lower.includes("network") || lower.includes("failed to fetch")) {
    return "Could not reach media SFU. Check wss://media.connect.ekddigital.com / network.";
  }
  if (raw && raw.length < 160) {
    return `Could not connect media: ${raw}`;
  }
  return "Could not connect media. Check LIVEKIT_* / self-hosted SFU.";
}

export function useLiveRoom(opts: Options) {
  const [muted, setMuted] = useState(opts.preferMuted ?? true);
  const [cameraOff, setCameraOff] = useState(opts.preferCameraOff ?? true);
  const [handUp, setHandUp] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [live, setLive] = useState(false);
  const [mediaPending, setMediaPending] = useState(false);
  const [status, setStatus] = useState("Connecting…");
  const [tiles, setTiles] = useState<LiveTile[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatDraft, setChatDraft] = useState("");
  const [chatReplyTo, setChatReplyTo] = useState<ChatReplyTo | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [emojiCategory, setEmojiCategory] = useState<string>("smileys");
  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideos = useRef(new Map<string, HTMLVideoElement>());
  const remoteMuted = useRef(new Map<string, boolean>());
  const remoteCamOff = useRef(new Map<string, boolean>());
  const hands = useRef(new Map<string, boolean>());
  const mediaUrlRef = useRef(opts.mediaUrl);
  const switchBusyRef = useRef(false);
  const [activeBreakoutId, setActiveBreakoutId] = useState("");
  mediaUrlRef.current = opts.mediaUrl;

  const refreshTiles = useCallback(() => {
    const room = roomRef.current;
    const next: LiveTile[] = [
      {
        id: "local",
        label: opts.displayName || "You",
        kind: "local",
        muted,
        cameraOff,
        handUp,
      },
    ];
    if (room) {
      for (const p of room.remoteParticipants.values()) {
        next.push({
          id: p.identity,
          label: p.name || p.identity,
          kind: "remote",
          muted: remoteMuted.current.get(p.identity) ?? true,
          cameraOff: remoteCamOff.current.get(p.identity) ?? true,
          handUp: hands.current.get(p.identity) ?? false,
        });
      }
    }
    setTiles(next);
  }, [cameraOff, handUp, muted, opts.displayName]);

  const attachRemote = useCallback(
    (track: RemoteTrack, _pub: RemoteTrackPublication, participant: RemoteParticipant) => {
      if (track.kind === Track.Kind.Audio) {
        track.attach();
        remoteMuted.current.set(participant.identity, false);
      }
      if (track.kind === Track.Kind.Video) {
        remoteCamOff.current.set(participant.identity, false);
        const el = remoteVideos.current.get(participant.identity);
        if (el) track.attach(el);
      }
      refreshTiles();
    },
    [refreshTiles],
  );

  const handleWire = useCallback(
    (payload: RoomWire) => {
      if (payload.t === "chat") {
        setChatMessages((prev) => [
          ...prev,
          {
            id: payload.id,
            name: payload.name,
            text: payload.text,
            at: payload.at,
            replyTo: payload.replyTo,
          },
        ]);
        return;
      }
      if (payload.t === "hand") {
        hands.current.set(payload.id, payload.up);
        if (payload.id === opts.participantId || payload.id === "local") {
          setHandUp(payload.up);
        }
        refreshTiles();
      }
    },
    [opts.participantId, refreshTiles],
  );

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (opts.mediaMode !== "live" || !opts.mediaUrl || !opts.roomToken) {
        setMediaPending(true);
        setStatus("Media connects when the self-hosted LiveKit server is configured.");
        refreshTiles();
        return;
      }

      const wireRoom = (r: Room) => {
        r.on(RoomEvent.ConnectionStateChanged, (state) => {
          if (!cancelled) setStatus(`Connection: ${state}`);
        });
        r.on(RoomEvent.TrackSubscribed, attachRemote);
        r.on(RoomEvent.TrackUnsubscribed, (_t, pub, participant) => {
          if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, true);
          if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, true);
          refreshTiles();
        });
        r.on(RoomEvent.ParticipantConnected, () => refreshTiles());
        r.on(RoomEvent.ParticipantDisconnected, (p) => {
          remoteVideos.current.delete(p.identity);
          hands.current.delete(p.identity);
          refreshTiles();
        });
        r.on(RoomEvent.DataReceived, (payload) => {
          const wire = decodeWire(payload);
          if (wire) handleWire(wire);
        });
        r.on(RoomEvent.TrackMuted, (pub, participant) => {
          if (participant.isLocal) return;
          if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, true);
          if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, true);
          refreshTiles();
        });
        r.on(RoomEvent.TrackUnmuted, (pub, participant) => {
          if (participant.isLocal) return;
          if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, false);
          if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, false);
          refreshTiles();
        });
      };

      const connectOnce = async (url: string, token: string) => {
        const active = roomRef.current;
        if (!active) throw new Error("Media room missing");
        await active.connect(normalizeMediaUrl(url), token);
        if (cancelled) return;
        // Device toggles must not look like SFU failures.
        try {
          await active.localParticipant.setMicrophoneEnabled(!(opts.preferMuted ?? true));
          await active.localParticipant.setCameraEnabled(!(opts.preferCameraOff ?? true));
        } catch {
          /* permissions / device absent — still connected */
        }
        if (cancelled) return;
        const cam = active.localParticipant.getTrackPublication(Track.Source.Camera);
        if (cam?.track && localVideoRef.current) cam.track.attach(localVideoRef.current);
        setLive(true);
        setMediaPending(false);
        setStatus("Connected");
        refreshTiles();
      };

      const first = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = first;
      wireRoom(first);

      try {
        await connectOnce(opts.mediaUrl, opts.roomToken);
      } catch (firstErr) {
        if (cancelled) return;
        // StrictMode remount / brief SFU blip: mint a fresh JWT and retry once on a new Room.
        let recovered = false;
        if (opts.meetingId && opts.participantId) {
          try {
            await new Promise((r) => setTimeout(r, 350));
            if (cancelled) return;
            const tok = await api.roomToken(opts.meetingId, opts.participantId);
            if (cancelled) return;
            if (tok.livekit_mode === "live" && tok.media?.url && tok.room_token) {
              try {
                first.disconnect();
              } catch {
                /* ignore */
              }
              const retryRoom = new Room({ adaptiveStream: true, dynacast: true });
              roomRef.current = retryRoom;
              wireRoom(retryRoom);
              await connectOnce(tok.media.url, tok.room_token);
              recovered = true;
            }
          } catch {
            /* fall through */
          }
        }
        if (!recovered && !cancelled) {
          setLive(false);
          setMediaPending(true);
          setStatus(mediaErrorMessage(firstErr));
          refreshTiles();
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, [
    attachRemote,
    handleWire,
    opts.mediaMode,
    opts.mediaUrl,
    opts.meetingId,
    opts.participantId,
    opts.preferCameraOff,
    opts.preferMuted,
    opts.roomToken,
    refreshTiles,
  ]);

  useEffect(() => {
    refreshTiles();
  }, [muted, cameraOff, handUp, refreshTiles]);

  async function toggleMute() {
    const next = !muted;
    setMuted(next);
    if (roomRef.current) await roomRef.current.localParticipant.setMicrophoneEnabled(!next);
  }

  async function toggleCamera() {
    const next = !cameraOff;
    setCameraOff(next);
    if (roomRef.current) {
      await roomRef.current.localParticipant.setCameraEnabled(!next);
      const cam = roomRef.current.localParticipant.getTrackPublication(Track.Source.Camera);
      if (cam?.track && localVideoRef.current) cam.track.attach(localVideoRef.current);
    }
  }

  async function toggleShare() {
    const next = !sharing;
    if (roomRef.current && live) {
      try {
        await roomRef.current.localParticipant.setScreenShareEnabled(next);
        setSharing(next);
      } catch {
        setSharing(false);
      }
    } else {
      setSharing(false);
    }
  }

  async function toggleHand() {
    const next = !handUp;
    setHandUp(next);
    const id = opts.participantId || "local";
    hands.current.set(id, next);
    const payload: RoomWire = {
      v: 1,
      t: "hand",
      id,
      name: opts.displayName || "You",
      up: next,
    };
    if (roomRef.current && live) {
      try {
        await roomRef.current.localParticipant.publishData(encodeWire(payload) as Uint8Array<ArrayBuffer>, {
          reliable: true,
        });
      } catch {
        /* local only */
      }
    }
    refreshTiles();
  }

  function startReply(m: ChatMessage) {
    setChatReplyTo({
      id: m.id,
      name: m.name,
      text: m.text.length > 120 ? `${m.text.slice(0, 117)}…` : m.text,
    });
    setEmojiOpen(false);
  }

  function cancelReply() {
    setChatReplyTo(null);
  }

  function insertEmoji(emoji: string) {
    setChatDraft((prev) => `${prev}${emoji}`);
    setEmojiOpen(false);
  }

  async function sendChat() {
    const text = chatDraft.trim();
    if (!text) return;
    const replyTo = chatReplyTo
      ? {
          id: chatReplyTo.id,
          name: chatReplyTo.name,
          text: chatReplyTo.text.slice(0, 240),
        }
      : undefined;
    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      name: opts.displayName || "You",
      text,
      at: Date.now(),
      replyTo,
    };
    setChatMessages((prev) => [...prev, msg]);
    setChatDraft("");
    setChatReplyTo(null);
    setEmojiOpen(false);
    if (roomRef.current && live) {
      try {
        await roomRef.current.localParticipant.publishData(
          encodeWire({
            v: 1,
            t: "chat",
            id: msg.id,
            name: msg.name,
            text: msg.text,
            at: msg.at,
            ...(replyTo ? { replyTo } : {}),
          }) as Uint8Array<ArrayBuffer>,
          { reliable: true },
        );
      } catch {
        /* local only until media live */
      }
    }
  }

  function bindLocalVideo(el: HTMLVideoElement | null) {
    localVideoRef.current = el;
    const room = roomRef.current;
    if (!el || !room) return;
    const cam = room.localParticipant.getTrackPublication(Track.Source.Camera);
    if (cam?.track) cam.track.attach(el);
  }

  function bindRemoteVideo(id: string, el: HTMLVideoElement | null) {
    if (!el) {
      remoteVideos.current.delete(id);
      return;
    }
    remoteVideos.current.set(id, el);
    const room = roomRef.current;
    const p = room?.remoteParticipants.get(id);
    if (!p) return;
    for (const pub of p.trackPublications.values()) {
      if (pub.track && pub.kind === Track.Kind.Video) pub.track.attach(el);
    }
  }

  function leave() {
    roomRef.current?.disconnect();
    roomRef.current = null;
  }

  const switchBreakoutRoom = useCallback(
    async (breakoutRoomId: string) => {
      const nextId = breakoutRoomId || "";
      if (nextId === (activeBreakoutId || "")) return true;
      if (!opts.meetingId || !opts.participantId) {
        setActiveBreakoutId(nextId);
        return true;
      }
      if (opts.mediaMode !== "live" || !mediaUrlRef.current) {
        setActiveBreakoutId(nextId);
        return true;
      }
      if (switchBusyRef.current) return false;
      switchBusyRef.current = true;
      setStatus(nextId ? "Moving to breakout…" : "Returning to main session…");
      try {
        const tok = await api.roomToken(
          opts.meetingId,
          opts.participantId,
          nextId || undefined,
        );
        try {
          roomRef.current?.disconnect();
        } catch {
          /* ignore */
        }
        remoteVideos.current.clear();
        remoteMuted.current.clear();
        remoteCamOff.current.clear();
        hands.current.clear();
        setChatMessages([]);

        const r = new Room({ adaptiveStream: true, dynacast: true });
        roomRef.current = r;
        r.on(RoomEvent.ConnectionStateChanged, (state) => {
          setStatus(`Connection: ${state}`);
        });
        r.on(RoomEvent.TrackSubscribed, attachRemote);
        r.on(RoomEvent.TrackUnsubscribed, (_t, pub, participant) => {
          if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, true);
          if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, true);
          refreshTiles();
        });
        r.on(RoomEvent.ParticipantConnected, () => refreshTiles());
        r.on(RoomEvent.ParticipantDisconnected, (p) => {
          remoteVideos.current.delete(p.identity);
          hands.current.delete(p.identity);
          refreshTiles();
        });
        r.on(RoomEvent.DataReceived, (payload) => {
          const wire = decodeWire(payload);
          if (wire) handleWire(wire);
        });
        r.on(RoomEvent.TrackMuted, (pub, participant) => {
          if (participant.isLocal) return;
          if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, true);
          if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, true);
          refreshTiles();
        });
        r.on(RoomEvent.TrackUnmuted, (pub, participant) => {
          if (participant.isLocal) return;
          if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, false);
          if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, false);
          refreshTiles();
        });

        const url = tok.media?.url || mediaUrlRef.current;
        await r.connect(normalizeMediaUrl(url), tok.room_token);
        mediaUrlRef.current = url;
        try {
          await r.localParticipant.setMicrophoneEnabled(!muted);
          await r.localParticipant.setCameraEnabled(!cameraOff);
        } catch {
          /* device optional */
        }
        const cam = r.localParticipant.getTrackPublication(Track.Source.Camera);
        if (cam?.track && localVideoRef.current) cam.track.attach(localVideoRef.current);
        setLive(true);
        setMediaPending(false);
        setStatus("Connected");
        setActiveBreakoutId(nextId);
        refreshTiles();
        return true;
      } catch (err) {
        setStatus(mediaErrorMessage(err));
        return false;
      } finally {
        switchBusyRef.current = false;
      }
    },
    [
      activeBreakoutId,
      attachRemote,
      cameraOff,
      handleWire,
      muted,
      opts.mediaMode,
      opts.meetingId,
      opts.participantId,
      refreshTiles,
    ],
  );

  return {
    muted,
    cameraOff,
    handUp,
    sharing,
    live,
    mediaPending,
    status,
    tiles,
    chatMessages,
    chatOpen,
    setChatOpen,
    chatDraft,
    setChatDraft,
    chatReplyTo,
    emojiOpen,
    setEmojiOpen,
    emojiCategory,
    setEmojiCategory,
    startReply,
    cancelReply,
    insertEmoji,
    toggleMute,
    toggleCamera,
    toggleShare,
    toggleHand,
    sendChat,
    bindLocalVideo,
    bindRemoteVideo,
    leave,
    activeBreakoutId,
    switchBreakoutRoom,
  };
}
