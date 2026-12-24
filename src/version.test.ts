import { describe, expect, it } from "vitest";
import packageJson from "../package.json";
import tauriConfig from "../src-tauri/tauri.conf.json";
import { APP_VERSION } from "./version";

describe("APP_VERSION", () => {
  it("matches the version the installers and the update feed use", () => {
    expect(tauriConfig.version).toBe(APP_VERSION);
    expect(packageJson.version).toBe(APP_VERSION);
  });
});
