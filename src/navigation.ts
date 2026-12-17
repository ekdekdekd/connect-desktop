export type Screen =
  | "home"
  | "meetings"
  | "auth"
  | "join"
  | "schedule"
  | "prejoin"
  | "lobby"
  | "room"
  | "after"
  | "settings";

export const SCREEN_LABELS: Record<Screen, string> = {
  home: "Home",
  meetings: "Meetings",
  auth: "Sign in",
  join: "Join",
  schedule: "Schedule",
  prejoin: "Pre-join",
  lobby: "Lobby",
  room: "Meeting",
  after: "After meeting",
  settings: "Settings",
};
