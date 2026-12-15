/** In-meeting data-channel payloads (aligned with connect-web). */

export type ChatMessage = {
  id: string;
  name: string;
  text: string;
  at: number;
};

export type RoomWire =
  | { v: 1; t: "chat"; id: string; name: string; text: string; at: number }
  | { v: 1; t: "react"; id: string; name: string; emoji: string }
  | { v: 1; t: "hand"; id: string; name: string; up: boolean };

const encoder = typeof TextEncoder !== "undefined" ? new TextEncoder() : null;
const decoder = typeof TextDecoder !== "undefined" ? new TextDecoder() : null;

export function encodeWire(payload: RoomWire): Uint8Array {
  const json = JSON.stringify(payload);
  const encoded = encoder ? encoder.encode(json) : new Uint8Array();
  return new Uint8Array(encoded);
}

export function decodeWire(data: Uint8Array): RoomWire | null {
  try {
    const raw = decoder ? decoder.decode(data) : "";
    const parsed = JSON.parse(raw) as RoomWire;
    if (!parsed || parsed.v !== 1 || typeof parsed.t !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}
