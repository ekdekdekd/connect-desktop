import { describe, expect, it } from "vitest";
import { getDraggableDialogOffset } from "./DraggableDialog";

const start = {
  offset: { x: 0, y: 0 },
  rect: { left: 288, top: 257, width: 448, height: 254 },
  viewport: { width: 1024, height: 768 },
};

describe("getDraggableDialogOffset", () => {
  it("applies pointer movement to the dialog offset", () => {
    expect(getDraggableDialogOffset(start, { x: 50, y: 40 })).toEqual({ x: 50, y: 40 });
  });

  it("keeps the dialog within the viewport when dragged past an edge", () => {
    expect(getDraggableDialogOffset(start, { x: 900, y: 900 })).toEqual({
      x: 276,
      y: 245,
    });
    expect(getDraggableDialogOffset(start, { x: -900, y: -900 })).toEqual({
      x: -276,
      y: -245,
    });
  });
});
