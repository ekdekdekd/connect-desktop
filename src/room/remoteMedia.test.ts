import { Track, type RemoteTrack } from "livekit-client";
import { describe, expect, it } from "vitest";
import { isMuted, isSharingScreen, shownVideo } from "./remoteMedia";

const camera = { sid: "camera" } as RemoteTrack;
const screen = { sid: "screen" } as RemoteTrack;

function person(tracks: Partial<Record<Track.Source, { track?: RemoteTrack; isMuted: boolean }>>) {
  return { getTrackPublication: (source: Track.Source) => tracks[source] };
}

describe("remote media", () => {
  it("shows a shared screen first and the camera again afterwards", () => {
    const cameraOn = { [Track.Source.Camera]: { track: camera, isMuted: false } };
    const sharing = person({ ...cameraOn, [Track.Source.ScreenShare]: { track: screen, isMuted: false } });

    expect(shownVideo(sharing)).toBe(screen);
    expect(isSharingScreen(sharing)).toBe(true);
    expect(shownVideo(person(cameraOn))).toBe(camera);
  });

  it("treats a muted or missing track as off", () => {
    expect(shownVideo(person({ [Track.Source.Camera]: { track: camera, isMuted: true } }))).toBeUndefined();
    expect(isMuted(person({}))).toBe(true);
  });
});
