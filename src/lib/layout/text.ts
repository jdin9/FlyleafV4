/**
 * Spine and title text rules (SPEC §5.5).
 *
 * Measuring real text needs a font, which only the browser or PDF renderer has. So the fit
 * functions take a `measure` callback that returns the text block's size at a font size, and
 * these rules stay testable without a browser.
 */
import { pointToView, rectHeight, rectWidth, titleBand, toView, type Orientation, type PlacedSpine, type Stack } from "./stack";

export const LARGE_TITLE_MAX_CHARS = 500;

export type SpineTextMode = "none" | "custom" | "title" | "number" | "roman";

/**
 * Which way small spine text runs on the book itself: "down" reads from the top of the book to the
 * bottom (the usual English spine, and level when the books are stacked), "up" the other way, and
 * "across" sits upright on a standing book, running across the spine.
 */
export type SpineTextDirection = "down" | "up" | "across";

/** Which edge of every spine's text block sits on the shared line: their tops, middles or bottoms. */
export type SpineTextAnchor = "top" | "middle" | "bottom";

/** How lines of text line up with each other (and, for the title on a shelf, across the row). */
export type TextAlign = "left" | "center" | "right";

/** Spine text can wrap onto at most this many lines, in any direction. */
export const SPINE_MAX_LINES = 3;

/**
 * Breaks text into lines no wider than `maxWidthMm`, at spaces, keeping any line breaks the
 * customer typed. Returns null if a single word is too wide, or more than `maxLines` lines are needed.
 */
export function wrapText(
  text: string,
  maxWidthMm: number,
  measureLine: (line: string) => number,
  maxLines = Infinity,
): string[] | null {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/ +/).filter((word) => word !== "");
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      if (measureLine(word) > maxWidthMm) return null;
      const candidate = line ? `${line} ${word}` : word;
      if (line && measureLine(candidate) > maxWidthMm) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
  }
  return lines.length > maxLines ? null : lines;
}

export type Box = { widthMm: number; heightMm: number };

export type TextFit = { fits: true } | { fits: false; reason: string };

/**
 * The large title always reads level on screen, standing or stacked. It must stay inside the band
 * every spine shares, so this is that band's size as the customer sees it.
 */
export function largeTitleBox(stack: Stack): Box {
  const band = toView(titleBand(stack), stack.arrangement.orientation);
  return { widthMm: rectWidth(band), heightMm: rectHeight(band) };
}

/**
 * Where the centre of the large title goes, in view coordinates. `positionPct` slides it along the
 * books' length: 0 = towards the bottom of the books, 100 = towards the top (left when stacked).
 * `rowAlign` places it along the row of books: "left" is the first book's end of the row (the left
 * end on a shelf, the bottom of a pile), "right" the last book's end.
 */
export function titleCenter(
  stack: Stack,
  block: Box,
  positionPct: number,
  rowAlign: TextAlign = "center",
): { xMm: number; yMm: number } {
  const band = titleBand(stack);
  const stacked = stack.arrangement.orientation === "stacked";
  // Room along the row, in book coordinates: the block's width standing, its height stacked.
  const across = stacked ? block.heightMm : block.widthMm;
  const xMm =
    rowAlign === "left" ? band.left + across / 2 : rowAlign === "right" ? band.right - across / 2 : (band.left + band.right) / 2;
  // Room along the books' length, in book coordinates: the block's height standing, its width stacked.
  const along = stacked ? block.widthMm : block.heightMm;
  const low = band.bottom + along / 2;
  const high = band.top - along / 2;
  const yMm = high < low ? (band.bottom + band.top) / 2 : low + ((high - low) * positionPct) / 100;
  return pointToView({ xMm, yMm }, stack.arrangement.orientation);
}

/**
 * The space for text on one spine, in book coordinates: the spine's width, and the shortest book's
 * height less an inset at each end.
 */
export function spineTextBox(spine: PlacedSpine, stack: Stack, insetMm = 0): Box {
  return { widthMm: spine.spineMm, heightMm: stack.shortestMm - 2 * insetMm };
}

/** Turns a measured line (its length and its thickness) into the space it takes up on the spine. */
export function spineLineBox(line: { lengthMm: number; thicknessMm: number }, direction: SpineTextDirection): Box {
  return direction === "across"
    ? { widthMm: line.lengthMm, heightMm: line.thicknessMm }
    : { widthMm: line.thicknessMm, heightMm: line.lengthMm };
}

/** Rotation in degrees (clockwise, as on screen) for spine text, given how the books are shown. */
export function spineTextAngle(orientation: Orientation, direction: SpineTextDirection): number {
  const book = orientation === "stacked" ? -90 : 0;
  const text = direction === "down" ? 90 : direction === "up" ? -90 : 0;
  return book + text;
}

export function checkLargeTitleLength(text: string): TextFit {
  if (text.length > LARGE_TITLE_MAX_CHARS) {
    return {
      fits: false,
      reason: `The title can be up to ${LARGE_TITLE_MAX_CHARS} characters. This one has ${text.length}.`,
    };
  }
  return { fits: true };
}

/** Does a measured block of text fit in its box? If not, explains why instead of trimming it. */
export function checkTextFits(measured: Box, box: Box): TextFit {
  if (measured.widthMm > box.widthMm) {
    return { fits: false, reason: "This text is wider than the space available, even at the smallest size. Try shorter text." };
  }
  if (measured.heightMm > box.heightMm) {
    return { fits: false, reason: "This text is taller than the shortest book, even at the smallest size. Try shorter text or fewer lines." };
  }
  return { fits: true };
}

/**
 * The largest font size (mm) between min and max at which the text still fits, found by halving.
 * Returns null if it doesn't fit even at the minimum size.
 */
export function largestFittingSize(
  measure: (fontSizeMm: number) => Box,
  box: Box,
  minSizeMm: number,
  maxSizeMm: number,
): number | null {
  const fitsAt = (size: number) => checkTextFits(measure(size), box).fits;
  if (!fitsAt(minSizeMm)) return null;
  if (fitsAt(maxSizeMm)) return maxSizeMm;
  let low = minSizeMm;
  let high = maxSizeMm;
  for (let step = 0; step < 30; step++) {
    const middle = (low + high) / 2;
    if (fitsAt(middle)) low = middle;
    else high = middle;
  }
  return low;
}

/**
 * Text shrinks itself to fit: the customer's chosen size if it fits, otherwise the largest size
 * (in `stepMm` steps, never below `minMm`) that does. Null if even the smallest size doesn't fit.
 * `fits` must get easier as the size gets smaller.
 */
export function shrinkToFit(fits: (sizeMm: number) => boolean, wantedMm: number, minMm: number, stepMm = 0.25): number | null {
  if (fits(wantedMm)) return wantedMm;
  if (wantedMm <= minMm || !fits(minMm)) return null;
  // Search whole steps above the minimum.
  let low = 0; // fits
  let high = Math.ceil((wantedMm - minMm) / stepMm); // doesn't fit (or is the wanted size)
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (fits(minMm + middle * stepMm)) low = middle;
    else high = middle;
  }
  return minMm + low * stepMm;
}

const ROMAN: [number, string][] = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];

export function toRoman(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 3999) {
    throw new RangeError(`Roman numerals cover 1 to 3999, not ${value}`);
  }
  let remaining = value;
  let result = "";
  for (const [amount, letters] of ROMAN) {
    while (remaining >= amount) {
      result += letters;
      remaining -= amount;
    }
  }
  return result;
}

/** The text that goes on one spine for the chosen mode (book numbers start at 1). */
export function spineLabel(
  mode: SpineTextMode,
  bookIndex: number,
  sources: { customText?: string; bookTitle?: string },
): string {
  switch (mode) {
    case "none":
      return "";
    case "custom":
      return sources.customText ?? "";
    case "title":
      return sources.bookTitle ?? "";
    case "number":
      return String(bookIndex + 1);
    case "roman":
      return toRoman(bookIndex + 1);
  }
}

/**
 * The line (in book coordinates, up the books) that every spine's text block lines up on, so the
 * blocks align with each other across the set. `anchor` says which edge of each block sits on it;
 * `positionPct` slides it from as low as possible (0) to as high as possible (100) while the
 * longest block (`blockMm` along the book) stays inside the band every book shares, `insetMm` from its ends.
 */
export function spineTextLine(
  stack: Stack,
  blockMm: number,
  positionPct: number,
  anchor: SpineTextAnchor,
  insetMm: number,
): number {
  const band = titleBand(stack);
  const low = band.bottom + insetMm;
  const high = band.top - insetMm;
  const offset = anchor === "bottom" ? 0 : anchor === "middle" ? blockMm / 2 : blockMm;
  const lowest = low + offset;
  const highest = high - blockMm + offset;
  if (highest < lowest) return (lowest + highest) / 2;
  return lowest + ((highest - lowest) * positionPct) / 100;
}
