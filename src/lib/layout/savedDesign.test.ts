import { describe, expect, it } from "vitest";
import { DEFAULT_SAVED_DESIGN, cleanDesignName, readSavedDesign } from "./index";

describe("saved designs", () => {
  it("reads back exactly what was saved", () => {
    const design = {
      ...DEFAULT_SAVED_DESIGN,
      unit: "in" as const,
      inchesAccepted: true,
      artwork: { path: "0b6f4a3e-7c1d-4f2e-9a8b-123456789abc/a.jpg", name: "Desert.jpg", widthPx: 5000, heightPx: 4000 },
      placement: { mmPerPx: 0.12, centerXMm: 80, centerYMm: 110 },
      title: { ...DEFAULT_SAVED_DESIGN.title, text: "The Long\nWay Home", align: "left" as const },
      spine: { ...DEFAULT_SAVED_DESIGN.spine, mode: "custom" as const, direction: "across" as const },
    };
    expect(readSavedDesign(JSON.parse(JSON.stringify(design)))).toEqual(design);
  });

  it("opens anything broken or missing with the defaults", () => {
    expect(readSavedDesign(null)).toEqual(DEFAULT_SAVED_DESIGN);
    const loaded = readSavedDesign({ product: "poster", textColor: "red", spine: { mode: "shout", sizeMm: 5 }, books: [] });
    expect(loaded.product).toBe("fullCover");
    expect(loaded.textColor).toBe(DEFAULT_SAVED_DESIGN.textColor);
    expect(loaded.spine).toMatchObject({ mode: "roman", sizeMm: 5 });
    expect(loaded.books).toEqual(DEFAULT_SAVED_DESIGN.books);
  });

  it("keeps a missing measurement missing, so the designer asks for it", () => {
    const loaded = readSavedDesign({ books: [{ heightMm: 200, coverMm: 120 }] });
    expect(loaded.books).toHaveLength(1);
    expect(loaded.books[0].spineMm).toBeNaN();
  });

  it("drops a placement without its picture", () => {
    expect(readSavedDesign({ placement: { mmPerPx: 0.1, centerXMm: 0, centerYMm: 0 } }).placement).toBeNull();
  });

  it("tidies names", () => {
    expect(cleanDesignName("  Lord of   the Rings  ")).toBe("Lord of the Rings");
    expect(cleanDesignName("x".repeat(200))).toHaveLength(80);
  });
});
