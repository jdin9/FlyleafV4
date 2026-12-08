/**
 * Where each book sits in the row, and the area the artwork must cover (SPEC §5.3).
 *
 * Coordinates are millimetres, as if the books stand side by side on a shelf, spines facing you:
 *   x = 0 is the left edge of the first spine, increasing to the right;
 *   y = 0 is the shelf (bottom of every book), increasing upward.
 * Books stand on the same shelf, so shorter books simply end lower at the top.
 *
 * These "book coordinates" describe the books themselves and never change. The customer can also
 * view the set **stacked**: lying flat in a pile, spines facing you, book 1 at the bottom and each
 * book's top at the left. That is the same picture turned a quarter turn anticlockwise, so the
 * artwork and the large title live in "view coordinates" (what the customer sees, x right, y up),
 * and `toView` converts between the two.
 */
import type { Book } from "./books";
import type { LayoutSettings } from "./settings";

export type Product = "fullCover" | "spineWrap";

/** A rectangle in shelf coordinates (mm). */
export type Rect = { left: number; right: number; bottom: number; top: number };

export type Orientation = "standing" | "stacked";
/** How a pile of books of different heights lines up: by their tops (left), centres, or bottoms (right). */
export type StackAlign = "left" | "center" | "right";
export type Arrangement = { orientation: Orientation; align: StackAlign };

export const DEFAULT_ARRANGEMENT: Arrangement = { orientation: "standing", align: "right" };

export type PlacedSpine = Book & {
  index: number;
  /** Left and right edges of this spine along the row. */
  leftMm: number;
  rightMm: number;
  /** Where the bottom of the book sits. Always 0 standing on a shelf; varies with the alignment when stacked. */
  bottomMm: number;
};

export type Stack = {
  arrangement: Arrangement;
  spines: PlacedSpine[];
  /** Spines plus the gaps between them: the width of the row on the shelf. */
  rowWidthMm: number;
  tallestMm: number;
  shortestMm: number;
};

/** Lines the books up with the configured gap between neighbours. */
export function computeStack(books: Book[], settings: LayoutSettings, arrangement: Arrangement = DEFAULT_ARRANGEMENT): Stack {
  const heights = books.map((book) => book.heightMm);
  const tallest = heights.length ? Math.max(...heights) : 0;
  const bottomFor = (book: Book) => {
    if (arrangement.orientation === "standing" || arrangement.align === "right") return 0;
    return arrangement.align === "left" ? tallest - book.heightMm : (tallest - book.heightMm) / 2;
  };
  const spines: PlacedSpine[] = [];
  let cursor = 0;
  books.forEach((book, index) => {
    if (index > 0) cursor += settings.spineGapMm;
    spines.push({ ...book, index, leftMm: cursor, rightMm: cursor + book.spineMm, bottomMm: bottomFor(book) });
    cursor += book.spineMm;
  });
  return {
    arrangement,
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
  return { left: spine.leftMm - side, right: spine.rightMm + side, bottom: spine.bottomMm, top: spine.bottomMm + spine.heightMm };
}

/** The whole flat cover of one book (back cover, spine, front cover), in book coordinates. */
export function coverRegion(spine: PlacedSpine): Rect {
  return {
    left: spine.leftMm - spine.coverMm,
    right: spine.rightMm + spine.coverMm,
    bottom: spine.bottomMm,
    top: spine.bottomMm + spine.heightMm,
  };
}

/**
 * Where text may print on one book's sheet, in book coordinates: the spine plus the spine-wrap
 * allowance (2 cm) onto the back and front covers, for both products. Text running past the spine,
 * like a title across the set, carries on this far and no further.
 */
export function textRegion(spine: PlacedSpine, settings: LayoutSettings): Rect {
  return {
    left: spine.leftMm - settings.spineWrapMm,
    right: spine.rightMm + settings.spineWrapMm,
    bottom: spine.bottomMm,
    top: spine.bottomMm + spine.heightMm,
  };
}

/** Just the spine itself, in book coordinates. */
export function spineRect(spine: PlacedSpine): Rect {
  return { left: spine.leftMm, right: spine.rightMm, bottom: spine.bottomMm, top: spine.bottomMm + spine.heightMm };
}

/**
 * The area a continuous artwork must fully cover, in book coordinates: every printed region, plus
 * the top clearance above the tallest book and any side clearance. The artwork may be larger, never
 * smaller. Use `viewArea` for the same area as the customer sees it.
 */
export function artworkArea(stack: Stack, product: Product, settings: LayoutSettings): Rect {
  if (stack.spines.length === 0) return { left: 0, right: 0, bottom: 0, top: 0 };
  const regions = stack.spines.map((spine) => printedRegion(spine, product, settings));
  return {
    left: Math.min(...regions.map((region) => region.left)) - settings.sideClearanceMm,
    right: Math.max(...regions.map((region) => region.right)) + settings.sideClearanceMm,
    bottom: Math.min(...regions.map((region) => region.bottom)),
    top: Math.max(...regions.map((region) => region.top)) + settings.topClearanceMm,
  };
}

/** Converts a rectangle from book coordinates to view coordinates (a quarter turn anticlockwise when stacked). */
export function toView(rect: Rect, orientation: Orientation): Rect {
  if (orientation === "standing") return rect;
  return { left: -rect.top, right: -rect.bottom, bottom: rect.left, top: rect.right };
}

/** Converts a point from book coordinates to view coordinates. */
export function pointToView(point: { xMm: number; yMm: number }, orientation: Orientation): { xMm: number; yMm: number } {
  return orientation === "standing" ? point : { xMm: -point.yMm, yMm: point.xMm };
}

/** The artwork area as the customer sees it. Artwork placement and zoom work in these coordinates. */
export function viewArea(stack: Stack, product: Product, settings: LayoutSettings): Rect {
  return toView(artworkArea(stack, product, settings), stack.arrangement.orientation);
}

/**
 * The band every spine shares, in book coordinates: across the whole row, from the highest bottom
 * to the lowest top. The large title must stay inside it so it lands on every book.
 */
export function titleBand(stack: Stack): Rect {
  if (stack.spines.length === 0) return { left: 0, right: 0, bottom: 0, top: 0 };
  return {
    left: 0,
    right: stack.rowWidthMm,
    bottom: Math.max(...stack.spines.map((spine) => spine.bottomMm)),
    top: Math.min(...stack.spines.map((spine) => spine.bottomMm + spine.heightMm)),
  };
}

export function rectWidth(rect: Rect): number {
  return rect.right - rect.left;
}

export function rectHeight(rect: Rect): number {
  return rect.top - rect.bottom;
}
