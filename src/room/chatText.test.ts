import { describe, expect, it } from "vitest";
import { splitChatText } from "./chatText";

describe("splitChatText", () => {
  it("creates safe links and keeps punctuation outside the link", () => {
    expect(splitChatText("Visit https://example.com/a_(b), then continue.")).toEqual([
      { kind: "text", text: "Visit " },
      {
        kind: "link",
        text: "https://example.com/a_(b)",
        href: "https://example.com/a_(b)",
      },
      { kind: "text", text: ", then continue." },
    ]);
  });

  it("leaves non-http schemes as plain text", () => {
    expect(splitChatText("javascript:alert(1)")).toEqual([
      { kind: "text", text: "javascript:alert(1)" },
    ]);
  });
});
