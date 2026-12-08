/**
 * The design the browser sends when it asks for a print file. The server never trusts its numbers
 * blindly: it checks every field, re-works the layout from the measurements with the admin's own
 * settings, and keeps the picture covering everything it must.
 */
import { normalizePlacement, type ImageSize, type Placement } from "./artwork";
import { validateBooks, type Book } from "./books";
import { buildSheet, type SheetDrawing, type SheetDesign, type TitleBlock } from "./drawing";
import { choosePaper, flatCoverSize, layoutSheet } from "./paper";
import type { SiteSettings } from "./siteSettings";
import { computeStack, viewArea, type Arrangement, type Product } from "./stack";
import { SPINE_MAX_LINES, type SpineTextAnchor, type SpineTextDirection, type TextAlign } from "./text";

export type PrintDesign = Omit<SheetDesign, "image"> & {
  /** Where the original picture is kept in storage: "<account id>/<file name>". */
  artworkPath: string;
  image: ImageSize;
  books: Book[];
  arrangement: Arrangement;
  fontKey: string;
};

export type ParseResult = { ok: true; design: PrintDesign } | { ok: false; problem: string };

const MAX_BOOKS = 60;
const MAX_TEXT = 200;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const oneOf = <T extends string>(value: unknown, options: readonly T[]): value is T => typeof value === "string" && options.includes(value as T);
const isColor = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const isText = (value: unknown): value is string => typeof value === "string" && value.length <= MAX_TEXT;
const ALIGNS = ["left", "center", "right"] as const;

/** Checks the shape of a design sent by the browser. Returns a plain-language problem if anything is off. */
export function parsePrintDesign(raw: unknown): ParseResult {
  const fail = (problem: string): ParseResult => ({ ok: false, problem });
  if (!isObject(raw)) return fail("The design is missing.");
  const d = raw;

  if (typeof d.artworkPath !== "string" || !/^[0-9a-f-]{36}\/[\w.-]{1,120}$/i.test(d.artworkPath)) return fail("The artwork file name isn't valid.");
  if (!isObject(d.image) || !isNumber(d.image.widthPx) || !isNumber(d.image.heightPx) || d.image.widthPx < 1 || d.image.heightPx < 1)
    return fail("The artwork size is missing.");
  if (!Array.isArray(d.books) || d.books.length < 1 || d.books.length > MAX_BOOKS) return fail(`Send between 1 and ${MAX_BOOKS} books.`);
  const books: Book[] = [];
  for (const book of d.books) {
    if (!isObject(book) || !isNumber(book.heightMm) || !isNumber(book.spineMm) || !isNumber(book.coverMm)) return fail("A book's measurements are missing.");
    books.push({ heightMm: book.heightMm, spineMm: book.spineMm, coverMm: book.coverMm });
  }
  if (validateBooks(books).length > 0) return fail("Some book measurements are outside what we can print.");
  if (!isObject(d.arrangement) || !oneOf(d.arrangement.orientation, ["standing", "stacked"] as const) || !oneOf(d.arrangement.align, ALIGNS))
    return fail("The arrangement isn't valid.");
  if (!oneOf(d.product, ["fullCover", "spineWrap"] as const)) return fail("Choose full cover or spine wrap.");
  if (!isObject(d.placement) || !isNumber(d.placement.mmPerPx) || !isNumber(d.placement.centerXMm) || !isNumber(d.placement.centerYMm) || d.placement.mmPerPx <= 0)
    return fail("The artwork position isn't valid.");
  if (typeof d.fontKey !== "string") return fail("Choose a font.");
  if (!isColor(d.textColor) || !isColor(d.coverColor) || !isColor(d.borderColor)) return fail("A colour isn't valid.");
  if (typeof d.textBorder !== "boolean") return fail("Text border must be on or off.");

  let title: TitleBlock | null = null;
  if (d.title !== null) {
    const t = d.title;
    if (
      !isObject(t) ||
      !Array.isArray(t.lines) ||
      t.lines.length > 20 ||
      !t.lines.every(isText) ||
      !isNumber(t.sizeMm) ||
      t.sizeMm <= 0 ||
      t.sizeMm > 200 ||
      !isObject(t.center) ||
      !isNumber(t.center.xMm) ||
      !isNumber(t.center.yMm) ||
      !isNumber(t.widthMm) ||
      !oneOf(t.align, ALIGNS)
    )
      return fail("The title isn't valid.");
    title = { lines: t.lines, sizeMm: t.sizeMm, center: { xMm: t.center.xMm, yMm: t.center.yMm }, widthMm: t.widthMm, align: t.align };
  }

  if (
    !Array.isArray(d.spineLines) ||
    d.spineLines.length !== books.length ||
    !d.spineLines.every((lines) => Array.isArray(lines) && lines.length <= SPINE_MAX_LINES && lines.every(isText))
  )
    return fail("The spine text isn't valid.");
  if (!isNumber(d.spineSizeMm) || d.spineSizeMm <= 0 || d.spineSizeMm > 50) return fail("The spine text size isn't valid.");
  if (!oneOf<SpineTextDirection>(d.spineDirection, ["down", "up", "across"])) return fail("The spine text direction isn't valid.");
  if (!oneOf<TextAlign>(d.spineAlign, ALIGNS)) return fail("The spine text alignment isn't valid.");
  if (!oneOf<SpineTextAnchor>(d.spineAnchor, ["top", "middle", "bottom"])) return fail("The spine text line-up isn't valid.");
  if (!isNumber(d.spineLineMm)) return fail("The spine text position isn't valid.");

  return {
    ok: true,
    design: {
      artworkPath: d.artworkPath,
      image: { widthPx: d.image.widthPx, heightPx: d.image.heightPx },
      books,
      arrangement: { orientation: d.arrangement.orientation, align: d.arrangement.align },
      product: d.product as Product,
      placement: d.placement as Placement,
      fontKey: d.fontKey,
      textColor: d.textColor,
      coverColor: d.coverColor,
      borderColor: d.borderColor,
      textBorder: d.textBorder,
      title,
      spineLines: d.spineLines as string[][],
      spineSizeMm: d.spineSizeMm,
      spineDirection: d.spineDirection,
      spineAlign: d.spineAlign,
      spineAnchor: d.spineAnchor,
      spineLineMm: d.spineLineMm,
    },
  };
}

export type PrintSheets = { ok: true; sheets: SheetDrawing[]; papers: string[] } | { ok: false; problem: string };

/**
 * Lays out every book's sheet from a checked design, using the admin's current paper sizes and
 * layout rules. `label` gives the text for each book's order label.
 */
export function printSheets(
  design: PrintDesign,
  site: SiteSettings,
  options: { watermark: boolean; label: (bookIndex: number, bookCount: number) => string },
): PrintSheets {
  const settings = site.layout;
  const stack = computeStack(design.books, settings, design.arrangement);
  // Keep the picture covering everything it must, whatever the browser sent.
  const placement = normalizePlacement(design.placement, design.image, viewArea(stack, design.product, settings), settings);
  const sheetDesign: SheetDesign = { ...design, placement };
  const sheets: SheetDrawing[] = [];
  const papers: string[] = [];
  for (const spine of stack.spines) {
    const choice = choosePaper(flatCoverSize(spine), site.papers, settings);
    if (!choice) return { ok: false, problem: `Book ${spine.index + 1} is too big for any paper size we print on right now.` };
    papers.push(choice.paper.name);
    sheets.push(
      buildSheet(stack, spine, layoutSheet(spine, choice, settings), settings, sheetDesign, {
        watermark: options.watermark,
        label: options.label(spine.index, stack.spines.length),
      }),
    );
  }
  return { ok: true, sheets, papers };
}
