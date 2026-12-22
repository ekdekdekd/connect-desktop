/** Keep aligned with connect-web clients/typescript (MTG-370). */

export type Meeting = {
  id: string;
  title: string;
  status: string;
  join_url: string;
  lobby_enabled: boolean;
  host_user_id?: string;
};

export type MediaInfo = { provider: string; url: string; mode: string };

export type BreakoutRoom = {
  id: string;
  name: string;
  assignments: string[];
  open: boolean;
};

export type BreakoutConfig = {
  status: "draft" | "open" | "closed" | string;
  duration_sec: number;
  ends_at?: string;
  allow_return: boolean;
  broadcast?: string;
  broadcast_at?: string;
  rooms: BreakoutRoom[];
  updated_at?: string;
  my_breakout_room_id?: string;
  livekit_room?: string;
  seconds_remaining?: number;
};

export type JoinResponse = {
  state: string;
  participant_id: string;
  meeting: Meeting;
  room_token?: string;
  media: MediaInfo;
  /** Server-authoritative: authenticated meeting host (or superadmin). */
  is_host?: boolean;
};

export type JoinContext = {
  meetingId: string;
  displayName: string;
  participantId: string;
  passcode?: string;
  roomToken?: string;
  mediaUrl?: string;
  mediaMode?: string;
  state?: string;
  isHost?: boolean;
};

export class ApiError extends Error {
  constructor(
    message: string,
    public code?: string,
    public status?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const TOKEN_KEY = "ekd_access_token";

/** Local default; production builds hit the live API unless VITE_EKD_API_BASE overrides. */
export function apiBase(): string {
  if (import.meta.env.VITE_EKD_API_BASE) return import.meta.env.VITE_EKD_API_BASE;
  if (import.meta.env.PROD) return "https://connect.ekddigital.com/v1";
  return "http://127.0.0.1:8080/v1";
}

export function getAccessToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAccessToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(`${apiBase()}${path}`, {
    method,
    headers: {
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return undefined as T;
  const data = res.headers.get("content-type")?.includes("json")
    ? await res.json()
    : null;
  if (!res.ok) {
    throw new ApiError(data?.detail || data?.title || res.statusText, data?.code, res.status);
  }
  return data as T;
}

export const api = {
  createSession(email: string, password: string, displayName?: string) {
    return request<{ access_token: string; user: { display_name: string } }>(
      "POST",
      "/sessions",
      { email, password, display_name: displayName },
    );
  },
  getSession() {
    return request<{ user: { display_name: string } }>("GET", "/sessions/me");
  },
  deleteSession() {
    return request<void>("DELETE", "/sessions/me");
  },
  listMeetings() {
    return request<{ items: Meeting[] }>("GET", "/meetings");
  },
  createMeeting(
    title: string,
    lobbyEnabled = false,
    passcode?: string,
    opts?: { usePmi?: boolean; meetingIdMode?: "generate" | "pmi"; startsAt?: Date },
  ) {
    const usePmi = opts?.usePmi === true || opts?.meetingIdMode === "pmi";
    const body: Record<string, unknown> = {
      title,
      kind: opts?.startsAt ? "scheduled" : "instant",
      lobby_enabled: lobbyEnabled,
      meeting_id_mode: usePmi ? "pmi" : "generate",
      use_pmi: usePmi,
    };
    if (opts?.startsAt) body.starts_at = opts.startsAt.toISOString();
    if (passcode) body.passcode = passcode;
    return request<Meeting>("POST", "/meetings", body, {
      "Idempotency-Key": crypto.randomUUID(),
    });
  },
  joinMeeting(meetingId: string, displayName: string, passcode?: string) {
    return request<JoinResponse>("POST", `/meetings/${encodeURIComponent(meetingId)}/join`, {
      display_name: displayName,
      passcode,
    });
  },
  lobbyStatus(meetingId: string, participantId: string) {
    const q = new URLSearchParams({ participant_id: participantId });
    return request<{
      state: string;
      waiting_count: number;
      waiting?: { id: string; display_name: string; joined_at?: string }[];
      room_token?: string;
      media?: MediaInfo;
      is_host?: boolean;
    }>("GET", `/meetings/${encodeURIComponent(meetingId)}/lobby?${q}`);
  },
  admitLobby(meetingId: string) {
    return request<{ state: string }>(
      "POST",
      `/meetings/${encodeURIComponent(meetingId)}/lobby/admit`,
    );
  },
  getPersonalRoom() {
    return request<PersonalRoom>("GET", "/me/personal-room");
  },
  updatePersonalRoom(patch: { passcode?: string; lobby_enabled?: boolean }) {
    return request<PersonalRoom>("PATCH", "/me/personal-room", patch);
  },
  claimHost(meetingId: string, hostKey: string) {
    return request<{ ok: boolean; host_user_id: string }>(
      "POST",
      `/meetings/${encodeURIComponent(meetingId)}/claim-host`,
      { host_key: hostKey },
    );
  },
  roomToken(meetingId: string, participantId: string, breakoutRoomId?: string) {
    return request<{
      room_token: string;
      media: MediaInfo;
      livekit_mode: string;
      livekit_room?: string;
      breakout_room_id?: string;
    }>("POST", `/meetings/${encodeURIComponent(meetingId)}/room-token`, {
      participant_id: participantId,
      ...(breakoutRoomId ? { breakout_room_id: breakoutRoomId } : {}),
    });
  },
  getBreakouts(meetingId: string, participantId?: string) {
    const q = participantId ? `?participant_id=${encodeURIComponent(participantId)}` : "";
    return request<BreakoutConfig>(
      "GET",
      `/meetings/${encodeURIComponent(meetingId)}/breakouts${q}`,
    );
  },
  putBreakouts(
    meetingId: string,
    body: {
      duration_sec?: number;
      allow_return?: boolean;
      rooms: Array<{ id?: string; name: string; assignments: string[]; open?: boolean }>;
    },
  ) {
    return request<BreakoutConfig>("PUT", `/meetings/${encodeURIComponent(meetingId)}/breakouts`, body);
  },
  openBreakouts(meetingId: string, durationSec?: number) {
    return request<BreakoutConfig>(
      "POST",
      `/meetings/${encodeURIComponent(meetingId)}/breakouts/open`,
      durationSec !== undefined ? { duration_sec: durationSec } : {},
    );
  },
  closeBreakouts(meetingId: string, roomId?: string) {
    return request<BreakoutConfig>(
      "POST",
      `/meetings/${encodeURIComponent(meetingId)}/breakouts/close`,
      roomId ? { room_id: roomId } : {},
    );
  },
  autoAssignBreakouts(meetingId: string, participantIds: string[]) {
    return request<BreakoutConfig>(
      "POST",
      `/meetings/${encodeURIComponent(meetingId)}/breakouts/auto-assign`,
      { participant_ids: participantIds },
    );
  },
  broadcastBreakouts(meetingId: string, message: string) {
    return request<BreakoutConfig>(
      "POST",
      `/meetings/${encodeURIComponent(meetingId)}/breakouts/broadcast`,
      { message },
    );
  },
};

export function parseMeetingId(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return "";
  try {
    const u = new URL(trimmed);
    const q = u.searchParams.get("meeting");
    if (q) return q;
    const parts = u.pathname.split("/").filter(Boolean);
    const jIdx = parts.findIndex((p) => p === "j" || p === "join");
    if (jIdx >= 0 && parts[jIdx + 1]) return parts[jIdx + 1]!;
    if (parts.length) return parts[parts.length - 1]!;
  } catch {
    /* raw id */
  }
  const digits = trimmed.replace(/\s+/g, "");
  if (/^\d{9,11}$/.test(digits)) return digits;
  const m = trimmed.match(/mtg_[\w-]+/i);
  return m ? m[0] : trimmed.replace(/\s+/g, "");
}

export function parsePasscodeFromLink(input: string): string {
  try {
    return new URL(input.trim()).searchParams.get("pwd") || "";
  } catch {
    return "";
  }
}

export type PersonalRoom = {
  meeting: Meeting;
  passcode: string;
  invite_link: string;
  invitation_text: string;
  host_key: string;
  host_name: string;
  meeting_id_display: string;
};
