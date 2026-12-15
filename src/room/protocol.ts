/** In-meeting data-channel payloads (aligned with connect-web). */

export type ChatReplyTo = {
  id: string;
  name: string;
  text: string;
};

export type ChatMessage = {
  id: string;
  name: string;
  text: string;
  at: number;
  replyTo?: ChatReplyTo;
};

export type RoomWire =
  | {
      v: 1;
      t: "chat";
      id: string;
      name: string;
      text: string;
      at: number;
      replyTo?: ChatReplyTo;
    }
  | { v: 1; t: "react"; id: string; name: string; emoji: string }
  | { v: 1; t: "hand"; id: string; name: string; up: boolean };

const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
const decoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;

function parseReplyTo(raw: unknown): ChatReplyTo | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || typeof o.name !== "string" || typeof o.text !== "string") {
    return undefined;
  }
  return {
    id: o.id,
    name: o.name,
    text: o.text.slice(0, 240),
  };
}

export function encodeWire(payload: RoomWire): Uint8Array {
  const json = JSON.stringify(payload);
  const encoded = encoder ? encoder.encode(json) : new Uint8Array();
  return new Uint8Array(encoded);
}

export function decodeWire(data: Uint8Array): RoomWire | null {
  try {
    const raw = decoder ? decoder.decode(data) : "";
    const parsed = JSON.parse(raw) as RoomWire & { replyTo?: unknown };
    if (!parsed || parsed.v !== 1 || typeof parsed.t !== "string") return null;
    if (parsed.t === "chat") {
      const replyTo = parseReplyTo(parsed.replyTo);
      return replyTo ? { ...parsed, replyTo } : { ...parsed, replyTo: undefined };
    }
    return parsed;
  } catch {
    return null;
  }
}
