import { describe, expect, it } from "vitest";
import { calculateGalleryLayout } from "./galleryLayout";

describe("calculateGalleryLayout", () => {
  it("uses one large tile for one participant and a side-by-side layout for two", () => {
    const one = calculateGalleryLayout(1, 1280, 720);
    const two = calculateGalleryLayout(2, 1280, 720);

    expect(one.columns).toBe(1);
    expect(one.rows).toBe(1);
    expect(two.columns).toBe(2);
    expect(two.rows).toBe(1);
  });

  it("reduces the page capacity when the gallery area is smaller", () => {
    const large = calculateGalleryLayout(50, 1600, 900);
    const compact = calculateGalleryLayout(50, 640, 420);
    const huge = calculateGalleryLayout(50, 5000, 5000);

    expect(large.pageSize).toBeLessThanOrEqual(25);
    expect(compact.pageSize).toBeLessThan(large.pageSize);
    expect(compact.pageSize).toBeLessThan(50);
    expect(huge.pageSize).toBe(25);
  });

  it("keeps every participant visible when the count fits the page", () => {
    const layout = calculateGalleryLayout(6, 1280, 720);

    expect(layout.pageSize).toBeGreaterThanOrEqual(6);
    expect(layout.columns * layout.rows).toBeGreaterThanOrEqual(6);
    expect(layout.tileWidth / layout.tileHeight).toBeCloseTo(16 / 9, 1);
  });
});
