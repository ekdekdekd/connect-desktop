import { describe, expect, it } from "vitest";
import { parseAuthDeepLink } from "./authDeepLink";

describe("parseAuthDeepLink", () => {
  it("reads access_token from query", () => {
    expect(
      parseAuthDeepLink("ekd-connect://auth/callback?access_token=abc%2B1&session_id=s"),
    ).toBe("abc+1");
  });

  it("falls back to hash fragment", () => {
    expect(parseAuthDeepLink("ekd-connect://auth/callback#access_token=fromhash")).toBe(
      "fromhash",
    );
  });

  it("rejects other schemes and paths", () => {
    expect(parseAuthDeepLink("https://connect.ekddigital.com/auth/callback?access_token=x")).toBe(
      null,
    );
    expect(parseAuthDeepLink("ekd-connect://join/abc")).toBe(null);
  });
});
