import { useCallback, useEffect, useRef, useState } from "react";
import {
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";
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
  mediaMode?: string;
  mediaUrl?: string;
  roomToken?: string;
  displayName: string;
  participantId: string;
  preferMuted?: boolean;
  preferCameraOff?: boolean;
};

export function useLiveRoom(opts: Options) {
  const [muted, setMuted] = useState(opts.preferMuted ?? true);
  const [cameraOff, setCameraOff] = useState(opts.preferCameraOff ?? true);
  const [handUp, setHandUp] = useState(false);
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
      const room = new Room({ adaptiveStream: true, dynacast: true });
      roomRef.current = room;
      room.on(RoomEvent.ConnectionStateChanged, (state) => {
        if (!cancelled) setStatus(`Connection: ${state}`);
      });
      room.on(RoomEvent.TrackSubscribed, attachRemote);
      room.on(RoomEvent.TrackUnsubscribed, (_t, pub, participant) => {
        if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, true);
        if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, true);
        refreshTiles();
      });
      room.on(RoomEvent.ParticipantConnected, () => refreshTiles());
      room.on(RoomEvent.ParticipantDisconnected, (p) => {
        remoteVideos.current.delete(p.identity);
        hands.current.delete(p.identity);
        refreshTiles();
      });
      room.on(RoomEvent.DataReceived, (payload) => {
        const wire = decodeWire(payload);
        if (wire) handleWire(wire);
      });
      room.on(RoomEvent.TrackMuted, (pub, participant) => {
        if (participant.isLocal) return;
        if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, true);
        if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, true);
        refreshTiles();
      });
      room.on(RoomEvent.TrackUnmuted, (pub, participant) => {
        if (participant.isLocal) return;
        if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, false);
        if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, false);
        refreshTiles();
      });

      try {
        await room.connect(opts.mediaUrl, opts.roomToken);
        if (cancelled) return;
        await room.localParticipant.setMicrophoneEnabled(!(opts.preferMuted ?? true));
        await room.localParticipant.setCameraEnabled(!(opts.preferCameraOff ?? true));
        const cam = room.localParticipant.getTrackPublication(Track.Source.Camera);
        if (cam?.track && localVideoRef.current) cam.track.attach(localVideoRef.current);
        setLive(true);
        setMediaPending(false);
        setStatus("Connected");
        refreshTiles();
      } catch {
        if (!cancelled) {
          setLive(false);
          setMediaPending(true);
          setStatus("Could not connect media. Check LIVEKIT_* / self-hosted SFU.");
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

  return {
    muted,
    cameraOff,
    handUp,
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
    toggleHand,
    sendChat,
    bindLocalVideo,
    bindRemoteVideo,
    leave,
  };
}
