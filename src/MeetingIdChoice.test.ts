import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MeetingIdChoice } from "./MeetingIdChoice";

describe("MeetingIdChoice", () => {
  it("reports a personal-room failure to signed-in users instead of asking them to sign in", () => {
    const markup = renderToStaticMarkup(
      createElement(MeetingIdChoice, {
        mode: "generate",
        name: "meeting-id-mode",
        signedIn: true,
        pmiLoading: false,
        pmiDisplay: "",
        pmiError: "Personal room unavailable",
        onChange: vi.fn(),
        onRetry: vi.fn(),
      }),
    );

    expect(markup).toContain("Personal room unavailable");
    expect(markup).toContain("Retry");
    expect(markup).not.toContain("Sign in to use your Personal Meeting ID.");
  });

  it("asks signed-out guests to sign in before using their personal meeting ID", () => {
    const markup = renderToStaticMarkup(
      createElement(MeetingIdChoice, {
        mode: "generate",
        name: "meeting-id-mode",
        signedIn: false,
        pmiLoading: false,
        pmiDisplay: "",
        pmiError: "",
        onChange: vi.fn(),
        onRetry: vi.fn(),
      }),
    );

    expect(markup).toContain("Sign in to use your Personal Meeting ID.");
  });
});
