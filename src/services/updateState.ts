/**
 * Pure state + formatting helpers for the in-app updater. No Tauri imports here so
 * everything stays unit-testable.
 */

export type UpdatePhase =
  | "idle"
  | "checking"
  | "available"
  | "downloading"
  | "ready"
  | "installing"
  | "error";

export type LastCheckResult = "upToDate" | "available" | "error";

export interface LastCheck {
  at: number;
  result: LastCheckResult;
  version?: string;
}

const NOTICE_PHASES: ReadonlySet<UpdatePhase> = new Set([
  "available",
  "downloading",
  "ready",
  "installing",
  "error",
]);

export interface NoticeVisibilityInput {
  phase: UpdatePhase;
  version: string;
  dismissedVersion: string | null;
  userInitiated: boolean;
}

export function isNoticeVisible(input: NoticeVisibilityInput): boolean {
  const { phase, version, dismissedVersion, userInitiated } = input;
  if (!NOTICE_PHASES.has(phase)) return false;
  if (phase === "error") return userInitiated && dismissedVersion !== version;
  if (phase === "downloading" || phase === "installing") return true;
  return dismissedVersion === null || dismissedVersion !== version;
}

export type DownloadEventLike =
  | { event: "Started"; data: { contentLength?: number | null } }
  | { event: "Progress"; data: { chunkLength: number } }
  | { event: "Finished" };

export interface DownloadProgress {
  downloaded: number;
  total: number | null;
  percent: number | null;
}

export const EMPTY_PROGRESS: DownloadProgress = { downloaded: 0, total: null, percent: null };

export function percentOf(downloaded: number, total: number | null): number | null {
  if (!total || total <= 0) return null;
  return Math.min(100, Math.max(0, Math.floor((downloaded / total) * 100)));
}

export function reduceDownloadEvent(
  prev: DownloadProgress,
  event: DownloadEventLike,
): DownloadProgress {
  switch (event.event) {
    case "Started": {
      const total = event.data.contentLength ?? null;
      return { downloaded: 0, total, percent: total ? 0 : null };
    }
    case "Progress": {
      const downloaded = prev.downloaded + event.data.chunkLength;
      return { downloaded, total: prev.total, percent: percentOf(downloaded, prev.total) };
    }
    case "Finished":
      return { ...prev, percent: 100 };
  }
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function summarizeNotes(body: string | undefined | null, maxChars = 220): string {
  if (!body) return "";
  const lines = body
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^#{1,6}\s+/, "")
        .replace(/^\s*[-*+]\s+/, "• ")
        .replace(/\*\*(.+?)\*\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
        .trim(),
    )
    .filter((line) => line.length > 0);
  const text = lines.slice(0, 4).join("\n");
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

export function normalizeVersion(version: string): string {
  return version.trim().replace(/^v/i, "");
}

export type VersionOrder = -1 | 0 | 1;

interface ParsedVersion {
  core: number[];
  prerelease: string[];
}

export function parseVersion(version: string): ParsedVersion | null {
  const normalized = normalizeVersion(version).split("+", 1)[0] ?? "";
  if (!normalized) return null;
  const [corePart, ...preParts] = normalized.split("-");
  const core = (corePart ?? "").split(".").map((part) => Number(part));
  if (core.length === 0 || core.some((n) => !Number.isInteger(n) || n < 0)) return null;
  const prerelease = preParts.length > 0 ? preParts.join("-").split(".").filter(Boolean) : [];
  return { core, prerelease };
}

function compareIdentifiers(a: string, b: string): VersionOrder {
  const aNum = /^\d+$/.test(a) ? Number(a) : null;
  const bNum = /^\d+$/.test(b) ? Number(b) : null;
  if (aNum !== null && bNum !== null) {
    if (aNum < bNum) return -1;
    if (aNum > bNum) return 1;
    return 0;
  }
  if (aNum !== null) return -1;
  if (bNum !== null) return 1;
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function compareVersions(left: string, right: string): VersionOrder {
  const a = parseVersion(left);
  const b = parseVersion(right);
  if (!a || !b) return 0;

  const len = Math.max(a.core.length, b.core.length);
  for (let i = 0; i < len; i++) {
    const av = a.core[i] ?? 0;
    const bv = b.core[i] ?? 0;
    if (av < bv) return -1;
    if (av > bv) return 1;
  }

  const aPre = a.prerelease.length > 0;
  const bPre = b.prerelease.length > 0;
  if (!aPre && !bPre) return 0;
  if (!aPre) return 1;
  if (!bPre) return -1;

  const preLen = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < preLen; i++) {
    const ai = a.prerelease[i];
    const bi = b.prerelease[i];
    if (ai === undefined) return -1;
    if (bi === undefined) return 1;
    const cmp = compareIdentifiers(ai, bi);
    if (cmp !== 0) return cmp;
  }
  return 0;
}

export function isRemoteNewer(remote: string, installed: string): boolean {
  return compareVersions(remote, installed) === 1;
}

export function shouldOfferUpdate(remote: string, installedCandidates: string[]): boolean {
  const remoteNorm = normalizeVersion(remote);
  const installed = installedCandidates
    .map(normalizeVersion)
    .filter((version) => version.length > 0);
  if (!remoteNorm || installed.length === 0) return false;
  return installed.every((candidate) => isRemoteNewer(remoteNorm, candidate));
}

export function describeLastCheck(
  last: LastCheck | null,
  phase: UpdatePhase,
): { key: string; params: Record<string, string> } {
  if (phase === "checking") return { key: "update.statusChecking", params: {} };
  if (phase === "downloading") return { key: "update.statusDownloading", params: {} };
  if (phase === "ready") return { key: "update.statusReady", params: {} };
  if (phase === "installing") return { key: "update.statusInstalling", params: {} };
  if (!last) return { key: "update.statusNever", params: {} };
  if (last.result === "available" && last.version) {
    return { key: "update.statusAvailable", params: { version: normalizeVersion(last.version) } };
  }
  return {
    key: last.result === "error" ? "update.statusFailed" : "update.statusUpToDate",
    params: {},
  };
}

export function formatCheckTime(at: number, localeTag: string): string {
  return new Intl.DateTimeFormat(localeTag, { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(at),
  );
}
