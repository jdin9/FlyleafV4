/**
 * Where each book sits in the row, and the area the artwork must cover (SPEC §5.3).
 *
 * Coordinates are millimetres, as if the books stand side by side on a shelf, spines facing you:
 *   x = 0 is the left edge of the first spine, increasing to the right;
 *   y = 0 is the shelf (bottom of every book), increasing upward.
 * Books stand on the same shelf, so shorter books simply end lower at the top.
 */
import type { Book } from "./books";
import type { LayoutSettings } from "./settings";

export type Product = "fullCover" | "spineWrap";

/** A rectangle in shelf coordinates (mm). */
export type Rect = { left: number; right: number; bottom: number; top: number };

export type PlacedSpine = Book & {
  index: number;
  /** Left and right edges of this spine along the row. */
  leftMm: number;
  rightMm: number;
};

export type Stack = {
  spines: PlacedSpine[];
  /** Spines plus the gaps between them: the width of the row on the shelf. */
  rowWidthMm: number;
  tallestMm: number;
  shortestMm: number;
};

/** Lines the books up left to right with the configured gap between neighbours. */
export function computeStack(books: Book[], settings: LayoutSettings): Stack {
  const spines: PlacedSpine[] = [];
  let cursor = 0;
  books.forEach((book, index) => {
    if (index > 0) cursor += settings.spineGapMm;
    spines.push({ ...book, index, leftMm: cursor, rightMm: cursor + book.spineMm });
    cursor += book.spineMm;
  });
  const heights = books.map((book) => book.heightMm);
  return {
    spines,
    rowWidthMm: cursor,
    tallestMm: heights.length ? Math.max(...heights) : 0,
    shortestMm: heights.length ? Math.min(...heights) : 0,
  };
}

/** How far printing extends past each side of a spine: the whole cover, or just the 2 cm wrap. */
export function sideExtentMm(book: Book, product: Product, settings: LayoutSettings): number {
  return product === "fullCover" ? book.coverMm : settings.spineWrapMm;
}

/** The part of the shelf picture that ends up printed on one book's cover. */
export function printedRegion(spine: PlacedSpine, product: Product, settings: LayoutSettings): Rect {
  const side = sideExtentMm(spine, product, settings);
  return { left: spine.leftMm - side, right: spine.rightMm + side, bottom: 0, top: spine.heightMm };
}

/**
 * The area a continuous artwork must fully cover: every printed region, plus the top clearance
 * above the tallest book and any side clearance. The artwork may be larger, never smaller.
 */
export function artworkArea(stack: Stack, product: Product, settings: LayoutSettings): Rect {
  if (stack.spines.length === 0) return { left: 0, right: 0, bottom: 0, top: 0 };
  const regions = stack.spines.map((spine) => printedRegion(spine, product, settings));
  return {
    left: Math.min(...regions.map((region) => region.left)) - settings.sideClearanceMm,
    right: Math.max(...regions.map((region) => region.right)) + settings.sideClearanceMm,
    bottom: 0,
    top: stack.tallestMm + settings.topClearanceMm,
  };
}

export function rectWidth(rect: Rect): number {
  return rect.right - rect.left;
}

export function rectHeight(rect: Rect): number {
  return rect.top - rect.bottom;
}
