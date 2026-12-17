import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_DISPLAY_NAME,
  getRememberedDisplayName,
  normalizeDisplayName,
  rememberDisplayName,
} from "./displayName";

describe("display name defaults", () => {
  const storage = {
    getItem: vi.fn<(key: string) => string | null>(),
    setItem: vi.fn<(key: string, value: string) => void>(),
  };

  beforeEach(() => {
    storage.getItem.mockReset().mockReturnValue(null);
    storage.setItem.mockReset();
    vi.stubGlobal("localStorage", storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses a friendly fallback and trims explicit values", () => {
    expect(normalizeDisplayName("  Ada Lovelace  ")).toBe("Ada Lovelace");
    expect(normalizeDisplayName("  ")).toBe(DEFAULT_DISPLAY_NAME);
  });

  it("remembers a guest name for later visits", () => {
    rememberDisplayName("  Guest Example ");

    expect(storage.setItem).toHaveBeenCalledWith(
      "ekd_connect_guest_display_name",
      "Guest Example",
    );
    storage.getItem.mockReturnValueOnce("  Guest Example ");
    expect(getRememberedDisplayName()).toBe("Guest Example");
  });

  it("uses the friendly guest fallback when no name is remembered", () => {
    expect(getRememberedDisplayName()).toBe(DEFAULT_DISPLAY_NAME);
  });
});
