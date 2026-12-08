import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAPER_SIZES,
  DEFAULT_PRICE_SETTINGS,
  DEFAULT_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  normalizeSiteSettings,
  paperIdFor,
  shippingFor,
  shrinkToFit,
  validateSiteSettings,
  artworkArea,
  bestDpiFor,
  checkLargeTitleLength,
  checkTextFits,
  choosePaper,
  computeStack,
  coverRegion,
  effectiveDpi,
  flatCoverSize,
  formatCad,
  formatLength,
  imageRect,
  initialPlacement,
  isLowResolution,
  isValidIsbn13,
  largeTitleBox,
  largestFittingSize,
  layoutSheet,
  panPlacement,
  pixelCrop,
  priceOrder,
  recenterPlacement,
  shouldSuggestSpineWrap,
  spineLabel,
  spineLineBox,
  spineTextAngle,
  spineTextBox,
  textRegion,
  spineTextLine,
  titleCenter,
  wrapText,
  toMm,
  toView,
  viewArea,
  toRoman,
  validateBooks,
  zoomPlacement,
  type Book,
  type ImageSize,
  type Rect,
} from "./index";

const settings = DEFAULT_SETTINGS;

/** The stakeholder sample from the original Flyleaf: four books, 23.5 cm tall. */
const sampleBooks: Book[] = [42.5, 40, 47.5, 22.5].map((spineMm) => ({ heightMm: 235, spineMm, coverMm: 150 }));

const covers = (outer: Rect, inner: Rect) =>
  outer.left <= inner.left + 1e-9 &&
  outer.right >= inner.right - 1e-9 &&
  outer.bottom <= inner.bottom + 1e-9 &&
  outer.top >= inner.top - 1e-9;

describe("units", () => {
  it("converts to millimetres", () => {
    expect(toMm(1, "in")).toBe(25.4);
    expect(toMm(42, "mm")).toBe(42);
  });

  it("formats in the customer's unit", () => {
    expect(formatLength(254, "in")).toBe("10 in");
    expect(formatLength(42.5, "mm")).toBe("42.5 mm");
  });
});

describe("book validation", () => {
  it("accepts the sample books", () => {
    expect(validateBooks(sampleBooks)).toEqual([]);
  });

  it("explains missing or unlikely measurements", () => {
    const issues = validateBooks([{ heightMm: 0, spineMm: 1, coverMm: 900 }]);
    expect(issues.map((issue) => issue.field)).toEqual(["heightMm", "spineMm", "coverMm"]);
    expect(issues[0].message).toMatch(/needed/);
  });

  it("checks ISBN-13 check digits", () => {
    expect(isValidIsbn13("978-0-306-40615-7")).toBe(true);
    expect(isValidIsbn13("9780306406158")).toBe(false);
    expect(isValidIsbn13("12345")).toBe(false);
  });
});

describe("stack layout (stakeholder sample)", () => {
  const stack = computeStack(sampleBooks, settings);

  it("places spines with a 2 mm gap", () => {
    expect(stack.spines.map((spine) => [spine.leftMm, spine.rightMm])).toEqual([
      [0, 42.5],
      [44.5, 84.5],
      [86.5, 134],
      [136, 158.5],
    ]);
    expect(stack.rowWidthMm).toBe(158.5);
  });

  it("uses the admin's gap setting", () => {
    expect(computeStack(sampleBooks, { ...settings, spineGapMm: 1 }).rowWidthMm).toBe(155.5);
  });

  it("requires artwork 2 cm past the outer spines and 2 mm above the tallest book for spine wraps", () => {
    expect(artworkArea(stack, "spineWrap", settings)).toEqual({ left: -20, right: 178.5, bottom: 0, top: 237 });
  });

  it("requires artwork across every cover for full covers", () => {
    expect(artworkArea(stack, "fullCover", settings)).toEqual({ left: -150, right: 308.5, bottom: 0, top: 237 });
  });

  it("tracks the tallest and shortest books", () => {
    const mixed = computeStack([{ heightMm: 200, spineMm: 30, coverMm: 130 }, ...sampleBooks], settings);
    expect(mixed.tallestMm).toBe(235);
    expect(mixed.shortestMm).toBe(200);
  });
});

describe("stacked view (books lying in a pile)", () => {
  const mixedBooks: Book[] = [
    { heightMm: 235, spineMm: 40, coverMm: 150 },
    { heightMm: 200, spineMm: 30, coverMm: 130 },
  ];
  const stacked = (align: "left" | "center" | "right") =>
    computeStack(mixedBooks, settings, { orientation: "stacked", align });

  it("ignores the alignment when standing: every book is on the shelf", () => {
    const stack = computeStack(mixedBooks, settings, { orientation: "standing", align: "left" });
    expect(stack.spines.map((spine) => spine.bottomMm)).toEqual([0, 0]);
  });

  it("lines the pile up by the books' bottoms, centres or tops", () => {
    expect(stacked("right").spines.map((spine) => spine.bottomMm)).toEqual([0, 0]);
    expect(stacked("center").spines.map((spine) => spine.bottomMm)).toEqual([0, 17.5]);
    expect(stacked("left").spines.map((spine) => spine.bottomMm)).toEqual([0, 35]);
  });

  it("turns the area a quarter turn: book tops to the left, book 1 at the bottom", () => {
    const area = artworkArea(stacked("left"), "spineWrap", settings);
    expect(area).toEqual({ left: -20, right: 92, bottom: 0, top: 237 });
    expect(viewArea(stacked("left"), "spineWrap", settings)).toEqual({ left: -237, right: -0, bottom: -20, top: 92 });
  });

  it("needs different zoom stacked, because the picture's shape is turned", () => {
    const wide: ImageSize = { widthPx: 4000, heightPx: 1000 };
    expect(bestDpiFor(wide, sampleBooks, "spineWrap", settings, { orientation: "stacked", align: "right" })).toBeGreaterThan(
      bestDpiFor(wide, sampleBooks, "spineWrap", settings),
    );
  });

  it("keeps the title inside the band every book shares", () => {
    // Left-aligned: tops line up at 235, the short book starts at 35, so the shared band is 35..235.
    expect(largeTitleBox(stacked("left"))).toEqual({ widthMm: 200, heightMm: 72 });
    const top = titleCenter(stacked("left"), { widthMm: 50, heightMm: 10 }, 100);
    expect(top).toEqual({ xMm: -210, yMm: 36 });
    const bottom = titleCenter(stacked("left"), { widthMm: 50, heightMm: 10 }, 0);
    expect(bottom.xMm).toBe(-60);
  });

  it("slides the title up and down when standing", () => {
    const standing = computeStack(sampleBooks, settings);
    expect(titleCenter(standing, { widthMm: 50, heightMm: 10 }, 0)).toEqual({ xMm: 79.25, yMm: 5 });
    expect(titleCenter(standing, { widthMm: 50, heightMm: 10 }, 100)).toEqual({ xMm: 79.25, yMm: 230 });
  });

  it("converts rectangles to the stacked view", () => {
    expect(toView({ left: 0, right: 40, bottom: 0, top: 235 }, "stacked")).toEqual({ left: -235, right: -0, bottom: 0, top: 40 });
  });
});

describe("artwork placement", () => {
  const image: ImageSize = { widthPx: 4000, heightPx: 3000 };
  const area = artworkArea(computeStack(sampleBooks, settings), "spineWrap", settings);

  it("starts as small as possible while covering the whole area", () => {
    const placement = initialPlacement(image, area, settings);
    expect(placement.mmPerPx).toBeCloseTo(237 / 3000);
    expect(covers(imageRect(placement, image), area)).toBe(true);
  });

  it("never lets a drag uncover part of the books", () => {
    const start = initialPlacement(image, area, settings);
    const dragged = panPlacement(start, 5000, -5000, image, area, settings);
    expect(covers(imageRect(dragged, image), area)).toBe(true);
  });

  it("zooms around the fingers and never below the covering size", () => {
    const start = initialPlacement(image, area, settings);
    const center = { xMm: start.centerXMm, yMm: start.centerYMm };
    const zoomed = zoomPlacement(start, 2, center, image, area, settings);
    expect(zoomed.mmPerPx).toBeCloseTo(start.mmPerPx * 2);
    const tooFar = zoomPlacement(start, 0.1, center, image, area, settings);
    expect(tooFar.mmPerPx).toBeCloseTo(start.mmPerPx);
    const capped = zoomPlacement(start, 100, center, image, area, settings);
    expect(capped.mmPerPx).toBeCloseTo(start.mmPerPx * settings.maxZoom);
  });

  it("recenters on the area", () => {
    const start = zoomPlacement(initialPlacement(image, area, settings), 2, { xMm: 0, yMm: 0 }, image, area, settings);
    const moved = panPlacement(start, 30, 10, image, area, settings);
    const centered = recenterPlacement(moved, image, area, settings);
    expect(centered.centerXMm).toBeCloseTo((area.left + area.right) / 2);
    expect(centered.mmPerPx).toBe(moved.mmPerPx);
  });

  it("keeps covering when books are added", () => {
    const start = initialPlacement(image, area, settings);
    const moreBooks = [...sampleBooks, { heightMm: 250, spineMm: 60, coverMm: 150 }];
    const biggerArea = artworkArea(computeStack(moreBooks, settings), "spineWrap", settings);
    const next = recenterPlacement(start, image, biggerArea, settings);
    expect(covers(imageRect(next, image), biggerArea)).toBe(true);
  });

  it("works out print resolution and the blurry warning", () => {
    const placement = initialPlacement(image, area, settings);
    expect(effectiveDpi(placement)).toBeCloseTo((25.4 * 3000) / 237);
    expect(isLowResolution(placement, settings)).toBe(false);
    const zoomed = zoomPlacement(placement, 2, { xMm: 0, yMm: 0 }, image, area, settings);
    expect(isLowResolution(zoomed, settings)).toBe(true);
  });

  it("suggests spine wraps when the image is too small for full covers", () => {
    expect(bestDpiFor(image, sampleBooks, "fullCover", settings)).toBeLessThan(300);
    expect(shouldSuggestSpineWrap(image, sampleBooks, settings)).toBe(true);
    expect(shouldSuggestSpineWrap({ widthPx: 8000, heightPx: 4000 }, sampleBooks, settings)).toBe(false);
  });

  it("finds the pixels that print on one book", () => {
    const placement = { mmPerPx: 0.1, centerXMm: 0, centerYMm: 150 };
    const crop = pixelCrop(placement, image, { left: 0, right: 40, bottom: 0, top: 235 });
    expect(crop.x).toBeCloseTo(2000);
    expect(crop.y).toBeCloseTo((300 - 235) / 0.1);
    expect(crop.width).toBeCloseTo(400);
    expect(crop.height).toBeCloseTo(2350);
  });
});

describe("text", () => {
  const stack = computeStack(sampleBooks, settings);

  it("limits the large title to 500 characters", () => {
    expect(checkLargeTitleLength("x".repeat(500)).fits).toBe(true);
    expect(checkLargeTitleLength("x".repeat(501)).fits).toBe(false);
  });

  it("sizes text boxes from the row and the shortest book", () => {
    expect(largeTitleBox(stack)).toEqual({ widthMm: 158.5, heightMm: 235 });
    expect(spineTextBox(stack.spines[3], stack)).toEqual({ widthMm: 22.5, heightMm: 235 });
    expect(spineTextBox(stack.spines[3], stack, 12)).toEqual({ widthMm: 22.5, heightMm: 211 });
  });

  it("wraps text onto lines that fit, keeping typed line breaks", () => {
    const width = (line: string) => line.length; // 1 mm per character
    expect(wrapText("The Complete Collection", 12, width)).toEqual(["The Complete", "Collection"]);
    expect(wrapText("One\nTwo three", 20, width)).toEqual(["One", "Two three"]);
    expect(wrapText("Unbreakable", 5, width)).toBeNull();
    expect(wrapText("a b c d", 1, width, 3)).toBeNull();
    expect(wrapText("a b c", 1, width, 3)).toEqual(["a", "b", "c"]);
  });

  it("places the title at either end of the row", () => {
    const shelf = computeStack(sampleBooks, settings);
    expect(titleCenter(shelf, { widthMm: 50, heightMm: 10 }, 0, "left").xMm).toBe(25);
    expect(titleCenter(shelf, { widthMm: 50, heightMm: 10 }, 0, "right").xMm).toBe(133.5);
    // Stacked, the row runs up the pile: "left" is the bottom book.
    const pile = computeStack(sampleBooks, settings, { orientation: "stacked", align: "right" });
    expect(titleCenter(pile, { widthMm: 50, heightMm: 10 }, 0, "left").yMm).toBe(5);
    expect(titleCenter(pile, { widthMm: 50, heightMm: 10 }, 0, "right").yMm).toBe(153.5);
  });

  it("lets text carry on 2 cm past the spine onto both covers", () => {
    const shelf = computeStack(sampleBooks, settings);
    expect(textRegion(shelf.spines[0], settings)).toEqual({ left: -20, right: 62.5, bottom: 0, top: 235 });
  });

  it("lines spine text up across the books and slides it up and down", () => {
    const shelf = computeStack(sampleBooks, settings); // all 235 tall
    // Bottoms on the line: from 12 mm up, to as high as a 50 mm block allows (235 - 12 - 50).
    expect(spineTextLine(shelf, 50, 0, "bottom", 12)).toBe(12);
    expect(spineTextLine(shelf, 50, 100, "bottom", 12)).toBe(173);
    // Tops on the line: the same blocks, measured at their tops.
    expect(spineTextLine(shelf, 50, 0, "top", 12)).toBe(62);
    expect(spineTextLine(shelf, 50, 100, "top", 12)).toBe(223);
    expect(spineTextLine(shelf, 50, 50, "middle", 12)).toBe(117.5);
  });

  it("turns spine text to the chosen direction", () => {
    const line = { lengthMm: 40, thicknessMm: 8 };
    expect(spineLineBox(line, "down")).toEqual({ widthMm: 8, heightMm: 40 });
    expect(spineLineBox(line, "across")).toEqual({ widthMm: 40, heightMm: 8 });
    expect(spineTextAngle("standing", "down")).toBe(90);
    expect(spineTextAngle("standing", "across")).toBe(0);
    // Top-to-bottom spine text reads level, left to right, when the books are stacked.
    expect(spineTextAngle("stacked", "down")).toBe(0);
    expect(spineTextAngle("stacked", "up")).toBe(-180);
  });

  it("explains instead of trimming when text doesn't fit", () => {
    const result = checkTextFits({ widthMm: 30, heightMm: 10 }, { widthMm: 22.5, heightMm: 235 });
    expect(result).toEqual({ fits: false, reason: expect.stringMatching(/wider/) });
  });

  it("finds the largest size that fits", () => {
    const measure = (size: number) => ({ widthMm: size * 10, heightMm: size });
    expect(largestFittingSize(measure, { widthMm: 50, heightMm: 100 }, 1, 20)).toBeCloseTo(5);
    expect(largestFittingSize(measure, { widthMm: 5, heightMm: 100 }, 1, 20)).toBeNull();
  });

  it("numbers spines", () => {
    expect(toRoman(4)).toBe("IV");
    expect(toRoman(1994)).toBe("MCMXCIV");
    expect(spineLabel("roman", 2, {})).toBe("III");
    expect(spineLabel("number", 0, {})).toBe("1");
    expect(spineLabel("title", 0, { bookTitle: "Dune" })).toBe("Dune");
    expect(spineLabel("none", 0, { customText: "x" })).toBe("");
  });
});

describe("print sheets", () => {
  const stack = computeStack(sampleBooks, settings);
  const book = stack.spines[1]; // 40 mm spine, 150 mm covers, 235 mm tall

  it("measures the whole flat cover, for either product", () => {
    expect(flatCoverSize(book)).toEqual({ widthMm: 340, heightMm: 235 });
    expect(coverRegion(book)).toEqual({ left: -105.5, right: 234.5, bottom: 0, top: 235 });
  });

  it("picks the smallest paper that fits, turning it sideways if needed", () => {
    const full = choosePaper(flatCoverSize(book), DEFAULT_PAPER_SIZES, settings);
    expect(full?.paper.id).toBe("tabloid");
    expect(full?.sheetWidthMm).toBeCloseTo(431.8);
    const narrow = choosePaper({ widthMm: 80, heightMm: 235 }, DEFAULT_PAPER_SIZES, settings);
    expect(narrow?.paper.id).toBe("letter");
    expect(narrow?.sheetHeightMm).toBeCloseTo(279.4);
  });

  it("returns nothing when no paper is big enough", () => {
    expect(choosePaper({ widthMm: 640, heightMm: 235 }, DEFAULT_PAPER_SIZES, settings)).toBeNull();
  });

  it("centres the cover and places the green fold lines", () => {
    const choice = choosePaper(flatCoverSize(book), DEFAULT_PAPER_SIZES, settings)!;
    const sheet = layoutSheet(book, choice, settings);
    const left = (431.8 - 340) / 2;
    expect(sheet.cover.x).toBeCloseTo(left);
    expect(sheet.foldLinesX.map((x) => Number(x.toFixed(2)))).toEqual(
      [left, left + 150, left + 190, left + 340].map((x) => Number(x.toFixed(2))),
    );
    expect(sheet.foldLinesY[1] - sheet.foldLinesY[0]).toBeCloseTo(235);
    // The label stays in the top margin, clear of the cover.
    expect(sheet.label).not.toBeNull();
    expect(sheet.label!.y + sheet.label!.sizeMm / 2 + 0.6).toBeLessThan(sheet.cover.y);
    expect(sheet.label!.x).toBeGreaterThan(sheet.cover.x);
  });
});

describe("shrinking text to fit", () => {
  it("keeps the chosen size when it fits, and otherwise the largest step that does", () => {
    expect(shrinkToFit((size) => size <= 10, 8, 2)).toBe(8);
    expect(shrinkToFit((size) => size <= 6.3, 12, 2)).toBe(6.25);
    expect(shrinkToFit((size) => size <= 1, 12, 2)).toBeNull();
  });
});

describe("pricing", () => {
  const [letter, , tabloid] = DEFAULT_PAPER_SIZES;

  it("prices printed orders: base + packaging + sheets + shipping", () => {
    const price = priceOrder("printed", [tabloid, tabloid, letter], DEFAULT_PRICE_SETTINGS, 1500);
    expect(price.totalCents).toBe(1500 + 300 + 2 * 700 + 400 + 1500);
    expect(price.lines.map((line) => line.label)).toContain("2 × Tabloid 11×17\" sheets");
  });

  it("prices PDF orders without packaging or shipping", () => {
    const price = priceOrder("pdf", [tabloid], DEFAULT_PRICE_SETTINGS, 1500);
    expect(price.totalCents).toBe(1500 + 400);
  });

  it("formats Canadian dollars", () => {
    expect(formatCad(5100)).toBe("$51.00");
  });
});

describe("site settings", () => {
  it("falls back to the defaults for anything missing or broken", () => {
    const loaded = normalizeSiteSettings({ layout: { spineGapMm: 3, minDpi: "lots" }, papers: "nope" });
    expect(loaded.layout.spineGapMm).toBe(3);
    expect(loaded.layout.minDpi).toBe(300);
    expect(loaded.papers).toEqual(DEFAULT_PAPER_SIZES);
    expect(normalizeSiteSettings(null)).toEqual(DEFAULT_SITE_SETTINGS);
  });

  it("keeps stored paper sizes, short side first", () => {
    const loaded = normalizeSiteSettings({
      papers: [{ id: "letter", name: "Letter", widthMm: 279.4, heightMm: 215.9, printPriceCents: 250, digitalPriceCents: 100, active: false }],
    });
    expect(loaded.papers[0]).toMatchObject({ widthMm: 215.9, heightMm: 279.4, active: false });
  });

  it("explains problems before saving", () => {
    expect(validateSiteSettings(DEFAULT_SITE_SETTINGS)).toEqual([]);
    const broken = {
      ...DEFAULT_SITE_SETTINGS,
      layout: { ...DEFAULT_SETTINGS, spineGapMm: 50 },
      papers: DEFAULT_PAPER_SIZES.map((paper) => ({ ...paper, active: false })),
    };
    expect(validateSiteSettings(broken)).toEqual([
      "Gap between spines (mm) must be between 0 and 10.",
      "Switch on at least one paper size.",
    ]);
  });

  it("only chooses paper sizes that are switched on", () => {
    const lettersOnly = DEFAULT_PAPER_SIZES.map((paper) => ({ ...paper, active: paper.id === "letter" }));
    expect(choosePaper({ widthMm: 250, heightMm: 190 }, lettersOnly, settings)?.paper.id).toBe("letter");
    expect(choosePaper({ widthMm: 340, heightMm: 235 }, lettersOnly, settings)).toBeNull();
  });

  it("charges shipping by country, with an optional fee for everywhere else", () => {
    const shipping = { rates: [{ country: "CA", cents: 1500 }, { country: "US", cents: 2500 }], everywhereElseCents: null };
    expect(shippingFor("ca", shipping)).toBe(1500);
    expect(shippingFor("US", shipping)).toBe(2500);
    expect(shippingFor("FR", shipping)).toBeNull();
    expect(shippingFor("FR", { ...shipping, everywhereElseCents: 4000 })).toBe(4000);
  });

  it("turns an old flat shipping fee into a fee for everywhere, and drops bad countries", () => {
    expect(normalizeSiteSettings({ pricing: { flatShippingCents: 1800 } }).shipping).toEqual({
      rates: [{ country: "CA", cents: 1800 }],
      everywhereElseCents: 1800,
    });
    const loaded = normalizeSiteSettings({
      shipping: { rates: [{ country: "us", cents: 2500 }, { country: "US", cents: 1 }, { country: "XX", cents: 5 }], everywhereElseCents: null },
    });
    expect(loaded.shipping).toEqual({ rates: [{ country: "US", cents: 2500 }], everywhereElseCents: null });
  });

  it("explains shipping problems before saving", () => {
    const shipping = { rates: [{ country: "CA", cents: 1500 }, { country: "CA", cents: -1 }], everywhereElseCents: null };
    expect(validateSiteSettings({ ...DEFAULT_SITE_SETTINGS, shipping })).toEqual([
      "Shipping: Canada is listed twice.",
      "Shipping to Canada can't be negative.",
    ]);
    expect(validateSiteSettings({ ...DEFAULT_SITE_SETTINGS, shipping: { rates: [], everywhereElseCents: null } })).toEqual([
      "Add at least one country to ship to.",
    ]);
  });

  it("makes unique ids for new paper sizes", () => {
    expect(paperIdFor("A3 Poster!", [])).toBe("a3-poster");
    expect(paperIdFor("Letter", ["letter"])).toBe("letter-2");
  });
});
