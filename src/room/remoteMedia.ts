import { Track, type RemoteParticipant, type RemoteTrack } from "livekit-client";

type Publication = { track?: RemoteTrack; isMuted: boolean };
type Person = { getTrackPublication(source: Track.Source): Publication | undefined };

function playing(person: Person, source: Track.Source): RemoteTrack | undefined {
  const publication = person.getTrackPublication(source);
  return publication && !publication.isMuted ? publication.track : undefined;
}

export function isMuted(person: Person): boolean {
  return !playing(person, Track.Source.Microphone);
}

export function isSharingScreen(person: Person): boolean {
  return !!playing(person, Track.Source.ScreenShare);
}

/** A shared screen comes before the camera, which returns when sharing stops. */
export function shownVideo(person: Person): RemoteTrack | undefined {
  return playing(person, Track.Source.ScreenShare) ?? playing(person, Track.Source.Camera);
}

export function showVideo(person: RemoteParticipant, el: HTMLVideoElement): void {
  const shown = shownVideo(person);
  for (const { track } of person.trackPublications.values()) {
    if (!track || track === shown || track.kind !== Track.Kind.Video) continue;
    if (track.attachedElements.includes(el)) track.detach(el);
  }
  if (shown && !shown.attachedElements.includes(el)) shown.attach(el);
}
