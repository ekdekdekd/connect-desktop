import type { AudioCaptureOptions } from "livekit-client";

const KEY = "ekd-connect.original-sound";

/** Original sound suits music and instruments; the default suits speech. */
export function prefersOriginalSound(): boolean {
  return localStorage.getItem(KEY) === "on";
}

export function setPrefersOriginalSound(on: boolean): void {
  localStorage.setItem(KEY, on ? "on" : "off");
}

export function microphoneOptions(): AudioCaptureOptions {
  const speech = !prefersOriginalSound();
  return { echoCancellation: speech, noiseSuppression: speech, autoGainControl: speech };
}
