import { useCallback, useEffect, useRef, useState } from "react";
import {
  ConnectionState,
  Room,
  RoomEvent,
  Track,
  type LocalTrackPublication,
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
import {
  createMediaDiagnosticsSnapshot,
  type MediaStatsInput,
} from "./mediaDiagnostics";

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
    return "Media server rejected the room token. Rejoin to refresh it; check LiveKit credentials if this persists.";
  }
  if (lower.includes("timeout") || lower.includes("network") || lower.includes("failed to fetch")) {
    return "Could not reach the media server. Check the network or firewall, then rejoin to retry.";
  }
  if (raw) {
    return `Could not connect media: ${raw.slice(0, 140)}`;
  }
  return "Could not connect to the media server. Check the network or rejoin to refresh the room token.";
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
  const [cameraPreviewError, setCameraPreviewError] = useState<string | null>(null);
  const [microphoneError, setMicrophoneError] = useState<string | null>(null);
  const tileStateRef = useRef({ muted, cameraOff, handUp });
  const roomRef = useRef<Room | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localPreviewRef = useRef<MediaStream | null>(null);
  const previewRequestRef = useRef(0);
  const cameraOffRef = useRef(cameraOff);
  const mutedRef = useRef(muted);
  const remoteVideos = useRef(new Map<string, HTMLVideoElement>());
  const remoteMuted = useRef(new Map<string, boolean>());
  const remoteCamOff = useRef(new Map<string, boolean>());
  const hands = useRef(new Map<string, boolean>());
  const mediaUrlRef = useRef(opts.mediaUrl);
  const switchBusyRef = useRef(false);
  const [activeBreakoutId, setActiveBreakoutId] = useState("");
  mediaUrlRef.current = opts.mediaUrl;
  cameraOffRef.current = cameraOff;
  mutedRef.current = muted;
  tileStateRef.current = { muted, cameraOff, handUp };

  const refreshTiles = useCallback(() => {
    const room = roomRef.current;
    const tileState = tileStateRef.current;
    const next: LiveTile[] = [
      {
        id: "local",
        label: opts.displayName || "You",
        kind: "local",
        muted: tileState.muted,
        cameraOff: tileState.cameraOff,
        handUp: tileState.handUp,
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
  }, [opts.displayName]);

  const stopLocalPreview = useCallback(() => {
    previewRequestRef.current++;
    const preview = localPreviewRef.current;
    if (!preview) return;
    preview.getTracks().forEach((track) => track.stop());
    localPreviewRef.current = null;
    if (localVideoRef.current?.srcObject === preview) {
      localVideoRef.current.srcObject = null;
    }
  }, []);

  const startLocalPreview = useCallback(
    async (enabled: boolean) => {
      if (!enabled) {
        stopLocalPreview();
        setCameraPreviewError(null);
        return;
      }
      const requestId = ++previewRequestRef.current;
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraPreviewError("Local camera preview is unavailable in this window.");
        return;
      }
      try {
        if (!localPreviewRef.current) {
          const preview = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
          if (requestId !== previewRequestRef.current) {
            preview.getTracks().forEach((track) => track.stop());
            return;
          }
          localPreviewRef.current = preview;
        }
        const video = localVideoRef.current;
        if (video && localPreviewRef.current) {
          video.srcObject = localPreviewRef.current;
          await video.play();
        }
        if (requestId !== previewRequestRef.current) return;
        setCameraPreviewError(null);
      } catch (error) {
        if (requestId !== previewRequestRef.current) return;
        stopLocalPreview();
        setCameraPreviewError(
          error instanceof Error && error.name === "NotAllowedError"
            ? "Camera access was denied. Allow camera access to preview video."
            : "Camera preview is unavailable. Check the camera and its permissions.",
        );
      }
    },
    [stopLocalPreview],
  );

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
        void startLocalPreview(!cameraOffRef.current);
        return;
      }

      const wireRoom = (r: Room) => {
        r.on(RoomEvent.ConnectionStateChanged, (state) => {
          if (cancelled) return;
          const connected = state === ConnectionState.Connected;
          setLive(connected || state === ConnectionState.Reconnecting);
          setMediaPending(!connected);
          setStatus(`Connection: ${state}`);
        });
        r.on(RoomEvent.TrackSubscribed, attachRemote);
        r.on(RoomEvent.TrackUnsubscribed, (track, pub, participant) => {
          track.detach();
          if (pub.kind === Track.Kind.Audio) remoteMuted.current.set(participant.identity, true);
          if (pub.kind === Track.Kind.Video) remoteCamOff.current.set(participant.identity, true);
          refreshTiles();
        });
        r.on(RoomEvent.ParticipantConnected, () => refreshTiles());
        r.on(RoomEvent.ParticipantDisconnected, (p) => {
          for (const publication of p.trackPublications.values()) {
            publication.track?.detach();
          }
          remoteVideos.current.delete(p.identity);
          hands.current.delete(p.identity);
          refreshTiles();
        });
        r.on(RoomEvent.LocalTrackPublished, (publication: LocalTrackPublication) => {
          if (publication.source === Track.Source.Camera && localVideoRef.current) {
            publication.track?.attach(localVideoRef.current);
          }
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
        stopLocalPreview();
        await active.connect(normalizeMediaUrl(url), token);
        if (cancelled) return;
        try {
          await active.localParticipant.setMicrophoneEnabled(!mutedRef.current);
          setMicrophoneError(null);
        } catch {
          mutedRef.current = true;
          setMuted(true);
          setMicrophoneError("Microphone could not start. Check the microphone and its permissions.");
        }
        try {
          await active.localParticipant.setCameraEnabled(!cameraOffRef.current);
          setCameraPreviewError(null);
        } catch {
          cameraOffRef.current = true;
          setCameraOff(true);
          setCameraPreviewError("Camera could not start. Check the camera and its permissions.");
        }
        if (cancelled) return;
        const cam = active.localParticipant.getTrackPublication(Track.Source.Camera);
        if (cam?.track && localVideoRef.current) cam.track.attach(localVideoRef.current);
        setLive(true);
        setMediaPending(false);
        setStatus("Connected");
        setCameraPreviewError(null);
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
          void startLocalPreview(!cameraOffRef.current);
          refreshTiles();
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
      roomRef.current?.disconnect();
      roomRef.current = null;
      stopLocalPreview();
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
    startLocalPreview,
    stopLocalPreview,
  ]);

  useEffect(() => {
    refreshTiles();
  }, [muted, cameraOff, handUp, refreshTiles]);

  async function toggleMute() {
    const next = !muted;
    mutedRef.current = next;
    setMuted(next);
    if (roomRef.current && live) {
      try {
        await roomRef.current.localParticipant.setMicrophoneEnabled(!next);
        setMicrophoneError(null);
      } catch {
        mutedRef.current = true;
        setMuted(true);
        setMicrophoneError("Microphone could not start. Check the microphone and its permissions.");
      }
    }
  }

  async function toggleCamera() {
    const next = !cameraOff;
    cameraOffRef.current = next;
    setCameraOff(next);
    if (roomRef.current && live) {
      try {
        await roomRef.current.localParticipant.setCameraEnabled(!next);
        setCameraPreviewError(null);
      } catch {
        cameraOffRef.current = true;
        setCameraOff(true);
        setCameraPreviewError("Camera could not start. Check the camera and its permissions.");
      }
      const cam = roomRef.current.localParticipant.getTrackPublication(Track.Source.Camera);
      if (cam?.track && localVideoRef.current) cam.track.attach(localVideoRef.current);
    } else {
      await startLocalPreview(!next);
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

  const bindLocalVideo = useCallback((el: HTMLVideoElement | null) => {
    localVideoRef.current = el;
    if (!el) return;
    const cam = roomRef.current?.localParticipant.getTrackPublication(Track.Source.Camera);
    if (cam?.track) {
      cam.track.attach(el);
    } else if (localPreviewRef.current) {
      el.srcObject = localPreviewRef.current;
      void el.play().catch((error: unknown) => {
        console.error("Could not play local camera preview", error);
      });
    }
  }, []);

  const bindRemoteVideo = useCallback((id: string, el: HTMLVideoElement | null) => {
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
  }, []);

  const captureDiagnostics = useCallback(async () => {
    const active = roomRef.current;
    if (!active) {
      throw new Error("Media session is not available yet. Join or retry the meeting first.");
    }

    const inputs: MediaStatsInput[] = [];
    const collect = async (
      direction: MediaStatsInput["direction"],
      publications: Iterable<{
        track?: {
          kind: string;
          getRTCStatsReport(): Promise<RTCStatsReport | undefined>;
        } | null;
      }>,
    ) => {
      for (const publication of publications) {
        const track = publication.track;
        if (!track) continue;
        const report = await track.getRTCStatsReport();
        if (report) inputs.push({ direction, kind: track.kind, report });
      }
    };

    await collect("outbound", active.localParticipant.trackPublications.values());
    for (const participant of active.remoteParticipants.values()) {
      await collect("inbound", participant.trackPublications.values());
    }

    return createMediaDiagnosticsSnapshot(inputs, {
      connectionState: active.state,
      participantCount: active.remoteParticipants.size + 1,
    });
  }, []);

  function leave() {
    roomRef.current?.disconnect();
    roomRef.current = null;
    stopLocalPreview();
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
        stopLocalPreview();
        await r.connect(normalizeMediaUrl(url), tok.room_token);
        mediaUrlRef.current = url;
        try {
          await r.localParticipant.setMicrophoneEnabled(!mutedRef.current);
          setMicrophoneError(null);
        } catch {
          mutedRef.current = true;
          setMuted(true);
          setMicrophoneError("Microphone could not start. Check the microphone and its permissions.");
        }
        try {
          await r.localParticipant.setCameraEnabled(!cameraOffRef.current);
          setCameraPreviewError(null);
        } catch {
          cameraOffRef.current = true;
          setCameraOff(true);
          setCameraPreviewError("Camera could not start. Check the camera and its permissions.");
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
        setLive(false);
        setMediaPending(true);
        void startLocalPreview(!cameraOffRef.current);
        return false;
      } finally {
        switchBusyRef.current = false;
      }
    },
    [
      activeBreakoutId,
      attachRemote,
      handleWire,
      opts.mediaMode,
      opts.meetingId,
      opts.participantId,
      refreshTiles,
      startLocalPreview,
      stopLocalPreview,
    ],
  );

  return {
    muted,
    cameraOff,
    cameraPreviewError,
    microphoneError,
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
    captureDiagnostics,
    leave,
    activeBreakoutId,
    switchBreakoutRoom,
  };
}
