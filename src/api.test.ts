import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";

const storage = new Map<string, string>();

beforeEach(() => {
  storage.clear();
  storage.set("ekd_access_token", "test-token");
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("personal room API errors", () => {
  it("preserves unauthorized status so the app can expire a stale session", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: "EKDC-AUTH-004", detail: "Session expired" }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    await expect(api.getPersonalRoom()).rejects.toMatchObject({
      status: 401,
      code: "EKDC-AUTH-004",
      message: "Session expired",
    });
  });

  it("preserves service failure status without treating it as sign-out", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ code: "EKDC-PMI-001", detail: "Personal room unavailable" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    await expect(api.getPersonalRoom()).rejects.toMatchObject({
      status: 500,
      code: "EKDC-PMI-001",
      message: "Personal room unavailable",
    });
  });
});
