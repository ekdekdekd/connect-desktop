import { beforeEach, describe, expect, it, vi } from "vitest";
import { acceptSignIn, parseAuthDeepLink, startSignIn } from "./authDeepLink";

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

describe("acceptSignIn", () => {
  beforeEach(() => {
    const items = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => items.get(k) ?? null,
      setItem: (k: string, v: string) => void items.set(k, v),
      removeItem: (k: string) => void items.delete(k),
    });
  });
  const link = (nonce: string) => `ekd-connect://auth/callback?access_token=t&nonce=${nonce}`;

  it("accepts the answer to its own sign-in once", () => {
    const nonce = startSignIn(0);
    expect(acceptSignIn(link(nonce), 1000)).toBe("t");
    expect(acceptSignIn(link(nonce), 2000)).toBe(null);
  });

  it("rejects links it did not ask for, and late ones", () => {
    expect(acceptSignIn(link("made-up"), 0)).toBe(null);
    const nonce = startSignIn(0);
    expect(acceptSignIn(link("made-up"), 1000)).toBe(null);
    expect(acceptSignIn(link(nonce), 11 * 60 * 1000)).toBe(null);
  });
});
