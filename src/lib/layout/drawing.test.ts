import { describe, expect, it } from "vitest";
import {
  DEFAULT_PAPER_SIZES,
  DEFAULT_SETTINGS,
  DEFAULT_SITE_SETTINGS,
  buildSheet,
  parsePrintDesign,
  printSheets,
  choosePaper,
  computeStack,
  flatCoverSize,
  initialPlacement,
  layoutSheet,
  sceneTextLines,
  sheetTransform,
  viewArea,
  type Arrangement,
  type SheetDesign,
  type TextDesign,
} from "./index";

const books = [42.5, 40, 47.5, 22.5].map((spineMm) => ({ heightMm: 235, spineMm, coverMm: 150 }));
const image = { widthPx: 6000, heightPx: 4000 };

const text: TextDesign = {
  title: { lines: ["The", "Lord"], sizeMm: 10, center: { xMm: 76, yMm: 120 }, widthMm: 30, align: "left" },
  spineLines: [["I"], ["II"], ["III"], ["IV"]],
  spineSizeMm: 7,
  spineDirection: "down",
  spineAlign: "center",
  spineAnchor: "bottom",
  spineLineMm: 12,
};

function setup(arrangement: Arrangement = { orientation: "standing", align: "right" }, product: SheetDesign["product"] = "fullCover") {
  const stack = computeStack(books, DEFAULT_SETTINGS, arrangement);
  const area = viewArea(stack, product, DEFAULT_SETTINGS);
  const design: SheetDesign = {
    ...text,
    product,
    image,
    placement: initialPlacement(image, area, DEFAULT_SETTINGS),
    textColor: "#000000",
    coverColor: "#112233",
    textBorder: true,
    borderColor: "#d6ad6b",
  };
  const spine = stack.spines[1];
  const choice = choosePaper(flatCoverSize(spine), DEFAULT_PAPER_SIZES, DEFAULT_SETTINGS)!;
  const sheet = layoutSheet(spine, choice, DEFAULT_SETTINGS);
  return { stack, spine, sheet, design };
}

describe("text lines", () => {
  it("lines the title up on its left edge, top line first", () => {
    const { stack } = setup();
    const title = sceneTextLines(stack, text).filter((line) => line.spine === null);
    expect(title.map((line) => line.text)).toEqual(["The", "Lord"]);
    expect(title[0].x).toBeCloseTo(61);
    expect(title[0].anchor).toBe("start");
    // Scene y points down, so the top line has the smaller y.
    expect(title[0].y).toBeLessThan(title[1].y);
  });

  it("puts reading-down spine text on the shared line by its bottom end", () => {
    const { stack } = setup();
    const lines = sceneTextLines(stack, text).filter((line) => line.spine !== null);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toMatchObject({ y: -12, anchor: "end", angle: 90 });
    expect(lines[1].x).toBeCloseTo((stack.spines[1].leftMm + stack.spines[1].rightMm) / 2);
  });

  it("stacks lines written across the spine upward from the shared line", () => {
    const { stack } = setup();
    const lines = sceneTextLines(stack, { ...text, spineDirection: "across", spineLines: [["A", "B"], [], [], []] });
    expect(lines.map((line) => line.text)).toEqual(["The", "Lord", "A", "B"]);
    const [a, b] = lines.slice(2);
    expect(a.y).toBeCloseTo(-(12 + 1.5 * 8.4));
    expect(b.y).toBeCloseTo(-(12 + 0.5 * 8.4));
  });
});

describe("sheet drawing", () => {
  it("draws only this book's spine text, plus the title clipped to the text area", () => {
    const { stack, spine, sheet, design } = setup();
    const drawing = buildSheet(stack, spine, sheet, DEFAULT_SETTINGS, design, { watermark: true, label: "Order" });
    const texts = drawing.shapes.filter((shape) => shape.kind === "text" && shape.font === "cover");
    expect(texts.map((shape) => shape.kind === "text" && shape.line.text)).toEqual(["The", "Lord", "II"]);
    const title = texts[0];
    // With the text border on, the title stops at the middle of each border line (1 mm in from the edge of the text area).
    expect(title.kind === "text" && title.clip?.width).toBeCloseTo(spine.spineMm + 2 * DEFAULT_SETTINGS.spineWrapMm - 2);
    const borders = drawing.shapes.filter((shape) => shape.kind === "line" && shape.transform !== null);
    expect(borders.map((line) => line.kind === "line" && line.x1)).toEqual([title.kind === "text" && title.clip?.x, title.kind === "text" && title.clip!.x + title.clip!.width]);
  });

  it("stacks the layers: fold marks under the picture, text border over the text, border along the whole picture", () => {
    for (const product of ["fullCover", "spineWrap"] as const) {
      const { stack, spine, sheet, design } = setup(undefined, product);
      const shapes = buildSheet(stack, spine, sheet, DEFAULT_SETTINGS, design, { watermark: false, label: "" }).shapes;
      const order = (test: (shape: (typeof shapes)[number]) => boolean) => shapes.findIndex(test);
      const lastIndex = (test: (shape: (typeof shapes)[number]) => boolean) => shapes.length - 1 - [...shapes].reverse().findIndex(test);
      const image = order((shape) => shape.kind === "image");
      expect(lastIndex((shape) => shape.kind === "line" && shape.transform === null)).toBeLessThan(image);
      expect(order((shape) => shape.kind === "line" && shape.transform !== null)).toBeGreaterThan(lastIndex((shape) => shape.kind === "text" && shape.font === "cover"));

      const picture = shapes[image];
      const border = shapes.find((shape) => shape.kind === "line" && shape.transform !== null);
      if (picture.kind !== "image" || border?.kind !== "line") throw new Error("missing shapes");
      const top = picture.clip ? picture.clip.y : picture.y;
      const height = picture.clip ? picture.clip.height : picture.height;
      expect(Math.min(border.y1, border.y2)).toBeCloseTo(top);
      expect(Math.abs(border.y2 - border.y1)).toBeCloseTo(height);
    }
  });

  it("runs a full cover's picture off the paper's sides but stops it at the book's top and bottom, and clips a spine wrap's", () => {
    const full = setup();
    const fullImage = buildSheet(full.stack, full.spine, full.sheet, DEFAULT_SETTINGS, full.design, { watermark: false, label: "" }).shapes.find(
      (shape) => shape.kind === "image",
    );
    if (fullImage?.kind !== "image" || !fullImage.clip) throw new Error("full cover picture should be clipped");
    // Exactly the bottom of the book, and 2 mm past the top.
    expect(fullImage.clip.height).toBeCloseTo(full.spine.heightMm + 2);
    expect(-(fullImage.clip.y + fullImage.clip.height)).toBeCloseTo(full.spine.bottomMm);
    expect(fullImage.clip.width).toBeGreaterThan(full.sheet.sheetWidthMm);

    const wrap = setup(undefined, "spineWrap");
    const drawing = buildSheet(wrap.stack, wrap.spine, wrap.sheet, DEFAULT_SETTINGS, wrap.design, { watermark: false, label: "" });
    expect(drawing.shapes[0]).toMatchObject({ kind: "rect", fill: "#112233" });
    const image = drawing.shapes.find((shape) => shape.kind === "image");
    expect(image?.kind === "image" && image.clip?.width).toBeCloseTo(wrap.spine.spineMm + 2 * DEFAULT_SETTINGS.spineWrapMm);
  });

  it("keeps the label in the top margin and draws no sideways fold marks", () => {
    const { stack, spine, sheet, design } = setup();
    const drawing = buildSheet(stack, spine, sheet, DEFAULT_SETTINGS, design, { watermark: true, label: "Proof · Book 2 of 4" });
    const marks = drawing.shapes.filter((shape) => shape.kind === "line" && shape.transform === null);
    expect(marks.length).toBeGreaterThan(0);
    for (const mark of marks) if (mark.kind === "line") expect(mark.x1).toBe(mark.x2);
    const box = drawing.shapes.find((shape) => shape.kind === "rect" && shape.fill === "#ffffff" && shape.y > 0);
    // Clear of the picture, which reaches 2 mm above the cover.
    expect(box?.kind === "rect" && box.y + box.height).toBeLessThanOrEqual(sheet.cover.y - DEFAULT_SETTINGS.topClearanceMm);
    expect(box?.kind === "rect" && box.x).toBeGreaterThan(sheet.cover.x);
  });

  it("adds the SAMPLE mark only when asked", () => {
    const { stack, spine, sheet, design } = setup();
    const has = (watermark: boolean) =>
      buildSheet(stack, spine, sheet, DEFAULT_SETTINGS, design, { watermark, label: "x" }).shapes.some(
        (shape) => shape.kind === "text" && shape.line.text === "SAMPLE",
      );
    expect(has(true)).toBe(true);
    expect(has(false)).toBe(false);
  });

  it("places the book's flat cover exactly where the sheet layout put it", () => {
    for (const orientation of ["standing", "stacked"] as const) {
      const { stack, spine, sheet } = setup({ orientation, align: "right" });
      const m = sheetTransform(stack, spine, sheet);
      // The back cover's top-left corner, in book coordinates, then view, then scene.
      const view = orientation === "standing" ? { x: spine.leftMm - spine.coverMm, y: spine.bottomMm + spine.heightMm } : { x: -(spine.bottomMm + spine.heightMm), y: spine.leftMm - spine.coverMm };
      const scene = { x: view.x, y: -view.y };
      const onSheet = { x: m[0] * scene.x + m[2] * scene.y + m[4], y: m[1] * scene.x + m[3] * scene.y + m[5] };
      expect(onSheet.x).toBeCloseTo(sheet.cover.x);
      expect(onSheet.y).toBeCloseTo(sheet.cover.y);
    }
  });
});

describe("print design from the browser", () => {
  const account = "0b6f4a3e-7c1d-4f2e-9a8b-123456789abc";
  function payload(overrides: Record<string, unknown> = {}) {
    const { design, stack } = setup();
    return {
      ...design,
      title: design.title,
      artworkPath: `${account}/picture.jpg`,
      books,
      arrangement: stack.arrangement,
      fontKey: "playfair",
      ...overrides,
    };
  }

  it("accepts a well-formed design and lays out one sheet per book", () => {
    const parsed = parsePrintDesign(JSON.parse(JSON.stringify(payload())));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const result = printSheets(parsed.design, DEFAULT_SITE_SETTINGS, { watermark: false, label: () => "" });
    expect(result.ok && result.sheets).toHaveLength(4);
  });

  it("refuses odd file names, colours and spine text", () => {
    expect(parsePrintDesign(payload({ artworkPath: "../other/picture.jpg" })).ok).toBe(false);
    expect(parsePrintDesign(payload({ textColor: "red" })).ok).toBe(false);
    expect(parsePrintDesign(payload({ spineLines: [["a", "b", "c", "d"], [], [], []] })).ok).toBe(false);
    expect(parsePrintDesign(payload({ books: [{ heightMm: 5, spineMm: 1, coverMm: 1 }] })).ok).toBe(false);
  });

  it("pulls a picture that was moved off the books back over them", () => {
    const parsed = parsePrintDesign(payload({ placement: { mmPerPx: 0.0001, centerXMm: 9999, centerYMm: 9999 } }));
    if (!parsed.ok) throw new Error(parsed.problem);
    const result = printSheets(parsed.design, DEFAULT_SITE_SETTINGS, { watermark: false, label: () => "" });
    const image = result.ok ? result.sheets[0].shapes.find((shape) => shape.kind === "image") : undefined;
    expect(image?.kind === "image" && image.width).toBeGreaterThan(100);
  });

  it("uses only switched-on paper, so testing on Letter refuses books that need bigger sheets", () => {
    const letterOnly = { ...DEFAULT_SITE_SETTINGS, papers: DEFAULT_SITE_SETTINGS.papers.map((paper) => ({ ...paper, active: paper.id === "letter" })) };
    const big = parsePrintDesign(payload());
    if (!big.ok) throw new Error(big.problem);
    expect(printSheets(big.design, letterOnly, { watermark: true, label: () => "" })).toMatchObject({ ok: false });

    const smallBooks = [18, 20].map((spineMm) => ({ heightMm: 180, spineMm, coverMm: 110 }));
    const small = parsePrintDesign(payload({ books: smallBooks, spineLines: [["I"], ["II"]] }));
    if (!small.ok) throw new Error(small.problem);
    const result = printSheets(small.design, letterOnly, { watermark: true, label: () => "" });
    expect(result).toMatchObject({ ok: true, papers: ['Letter 8.5×11"', 'Letter 8.5×11"'] });
  });
});
