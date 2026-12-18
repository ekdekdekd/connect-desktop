export type MediaStatsInput = {
  direction: "inbound" | "outbound";
  kind: string;
  report: RTCStatsReport;
};

export type MediaDiagnosticsSnapshot = {
  schemaVersion: 1;
  capturedAt: string;
  runtime: {
    userAgent: string;
    platform: string;
  };
  connectionState: string;
  participantCount: number;
  counterScope: string;
  selectedIcePath?: {
    localCandidateType?: string;
    remoteCandidateType?: string;
    protocol?: string;
    roundTripTimeMs?: number;
  };
  totals: {
    bytesSent: number;
    bytesReceived: number;
    packetsLost: number;
  };
  tracks: Array<{
    direction: "inbound" | "outbound";
    kind: string;
    codec?: string;
    bytes: number;
    packets?: number;
    packetsLost?: number;
    jitterMs?: number;
    frames?: number;
    framesDropped?: number;
    width?: number;
    height?: number;
    framesPerSecond?: number;
  }>;
};

function field(stat: RTCStats | undefined, name: string): unknown {
  return stat ? Reflect.get(stat, name) : undefined;
}

function numberField(stat: RTCStats | undefined, name: string): number | undefined {
  const value = field(stat, name);
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function stringField(stat: RTCStats | undefined, name: string): string | undefined {
  const value = field(stat, name);
  return typeof value === "string" ? value : undefined;
}

export function createMediaDiagnosticsSnapshot(
  inputs: MediaStatsInput[],
  context: { connectionState: string; participantCount: number },
): MediaDiagnosticsSnapshot {
  let bytesSent = 0;
  let bytesReceived = 0;
  let packetsLost = 0;
  const tracks: MediaDiagnosticsSnapshot["tracks"] = [];
  let selectedIcePath: MediaDiagnosticsSnapshot["selectedIcePath"];

  for (const input of inputs) {
    const statsById = new Map<string, RTCStats>();
    input.report.forEach((stat) => statsById.set(stat.id, stat));

    input.report.forEach((stat) => {
      if (stat.type === "candidate-pair" && !selectedIcePath) {
        const state = stringField(stat, "state");
        const selected = field(stat, "selected") === true;
        const nominated = field(stat, "nominated") === true;
        if (state === "succeeded" && (selected || nominated)) {
          const local = statsById.get(stringField(stat, "localCandidateId") ?? "");
          const remote = statsById.get(stringField(stat, "remoteCandidateId") ?? "");
          const roundTripTime = numberField(stat, "currentRoundTripTime");
          selectedIcePath = {
            localCandidateType: stringField(local, "candidateType"),
            remoteCandidateType: stringField(remote, "candidateType"),
            protocol: stringField(local, "protocol"),
            roundTripTimeMs:
              roundTripTime === undefined ? undefined : Math.round(roundTripTime * 1000),
          };
        }
      }

      if (stat.type !== `${input.direction}-rtp`) return;
      const direction = input.direction;
      const bytes = numberField(stat, direction === "inbound" ? "bytesReceived" : "bytesSent") ?? 0;
      const lost = numberField(stat, "packetsLost");
      if (direction === "inbound") {
        bytesReceived += bytes;
        packetsLost += lost ?? 0;
      } else {
        bytesSent += bytes;
      }
      const codec = statsById.get(stringField(stat, "codecId") ?? "");
      const jitter = numberField(stat, "jitter");
      tracks.push({
        direction,
        kind: stringField(stat, "kind") ?? input.kind,
        codec: stringField(codec, "mimeType"),
        bytes,
        packets: numberField(stat, direction === "inbound" ? "packetsReceived" : "packetsSent"),
        packetsLost: lost,
        jitterMs: jitter === undefined ? undefined : Math.round(jitter * 1000),
        frames: numberField(stat, direction === "inbound" ? "framesDecoded" : "framesEncoded"),
        framesDropped: numberField(stat, "framesDropped"),
        width: numberField(stat, "frameWidth"),
        height: numberField(stat, "frameHeight"),
        framesPerSecond: numberField(stat, "framesPerSecond"),
      });
    });
  }

  return {
    schemaVersion: 1,
    capturedAt: new Date().toISOString(),
    runtime: {
      userAgent: navigator.userAgent,
      platform: navigator.platform,
    },
    connectionState: context.connectionState,
    participantCount: context.participantCount,
    counterScope:
      "Cumulative per active WebRTC track; counters can reset after reconnect or track replacement.",
    selectedIcePath,
    totals: { bytesSent, bytesReceived, packetsLost },
    tracks,
  };
}
