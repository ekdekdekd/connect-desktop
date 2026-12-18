import { describe, expect, it } from "vitest";
import { createMediaDiagnosticsSnapshot } from "./mediaDiagnostics";

function report(entries: Record<string, unknown>[]): RTCStatsReport {
  const values = entries.map((entry, index) => ({
    id: String(entry.id ?? index),
    timestamp: 0,
    type: String(entry.type),
    ...entry,
  }));
  return new Map(values.map((value) => [value.id, value])) as unknown as RTCStatsReport;
}

describe("createMediaDiagnosticsSnapshot", () => {
  it("summarizes media traffic, loss, codec, and the selected ICE route without exposing stat IDs", () => {
    const snapshot = createMediaDiagnosticsSnapshot(
      [
        {
          direction: "inbound",
          kind: "video",
          report: report([
            {
              id: "inbound-1",
              type: "inbound-rtp",
              kind: "video",
              codecId: "codec-1",
              bytesReceived: 4096,
              packetsReceived: 40,
              packetsLost: 2,
              jitter: 0.025,
              framesDecoded: 18,
              framesDropped: 1,
              frameWidth: 640,
              frameHeight: 480,
              framesPerSecond: 15,
            },
            { id: "codec-1", type: "codec", mimeType: "video/VP8" },
            {
              id: "pair-1",
              type: "candidate-pair",
              state: "succeeded",
              selected: true,
              localCandidateId: "local-1",
              remoteCandidateId: "remote-1",
              currentRoundTripTime: 0.032,
            },
            {
              id: "local-1",
              type: "local-candidate",
              candidateType: "relay",
              protocol: "udp",
              address: "192.0.2.2",
            },
            {
              id: "remote-1",
              type: "remote-candidate",
              candidateType: "srflx",
              address: "192.0.2.3",
            },
          ]),
        },
        {
          direction: "outbound",
          kind: "audio",
          report: report([
            {
              id: "outbound-1",
              type: "outbound-rtp",
              kind: "audio",
              bytesSent: 2048,
              packetsSent: 20,
            },
          ]),
        },
      ],
      { connectionState: "connected", participantCount: 2 },
    );

    expect(snapshot.connectionState).toBe("connected");
    expect(snapshot.counterScope).toContain("Cumulative");
    expect(snapshot.selectedIcePath).toEqual({
      localCandidateType: "relay",
      remoteCandidateType: "srflx",
      protocol: "udp",
      roundTripTimeMs: 32,
    });
    expect(snapshot.totals).toEqual({
      bytesSent: 2048,
      bytesReceived: 4096,
      packetsLost: 2,
    });
    expect(snapshot.tracks[0]).toMatchObject({
      kind: "video",
      codec: "video/VP8",
      jitterMs: 25,
      frames: 18,
      framesDropped: 1,
      width: 640,
      height: 480,
    });
    expect(JSON.stringify(snapshot)).not.toContain("192.0.2.");
    expect(JSON.stringify(snapshot)).not.toContain("inbound-1");
  });

  it("returns an explicit empty media summary when stats are unavailable", () => {
    const snapshot = createMediaDiagnosticsSnapshot([], {
      connectionState: "disconnected",
      participantCount: 1,
    });

    expect(snapshot.selectedIcePath).toBeUndefined();
    expect(snapshot.totals).toEqual({ bytesSent: 0, bytesReceived: 0, packetsLost: 0 });
    expect(snapshot.tracks).toEqual([]);
  });
});
