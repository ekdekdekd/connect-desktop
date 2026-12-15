/** Map join API problem codes to user-facing copy (parity with connect-web). */

import { ApiError } from "./api";

const MESSAGES: Record<string, string> = {
  "EKDC-MEET-002": "Enter a display name.",
  "EKDC-MEET-003": "Meeting not found. Check the meeting ID or link.",
  "EKDC-MEET-019":
    "Incorrect passcode. Enter the passcode from the invitation, or ask the host.",
  "EKDC-MEET-020": "This meeting is locked. Ask the host to unlock it.",
  "EKDC-MEET-021": "Sign in is required to join this meeting.",
  "EKDC-MEDIA-001": "Could not prepare media. You can still enter the lobby or room.",
};

export function joinErrorMessage(err: unknown, fallback?: string): string {
  if (err instanceof ApiError && err.code && MESSAGES[err.code]) {
    return MESSAGES[err.code]!;
  }
  if (err instanceof ApiError) {
    if (err.message && !/^check the invitation$/i.test(err.message)) {
      return err.message;
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback || "Could not join. Check the meeting link, passcode, and try again.";
}
