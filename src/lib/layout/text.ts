/**
 * Spine and title text rules (SPEC §5.5).
 *
 * Measuring real text needs a font, which only the browser or PDF renderer has. So the fit
 * functions take a `measure` callback that returns the text block's size at a font size, and
 * these rules stay testable without a browser.
 */
import type { PlacedSpine, Stack } from "./stack";

export const LARGE_TITLE_MAX_CHARS = 500;

export type SpineTextMode = "none" | "custom" | "title" | "number" | "roman";

export type Box = { widthMm: number; heightMm: number };

export type TextFit = { fits: true } | { fits: false; reason: string };

/** The large title runs across all the spines and must stay within the shortest book's height. */
export function largeTitleBox(stack: Stack): Box {
  return { widthMm: stack.rowWidthMm, heightMm: stack.shortestMm };
}

/** Text on one spine fits that spine's width and stays within the shortest book's height. */
export function spineTextBox(spine: PlacedSpine, stack: Stack): Box {
  return { widthMm: spine.spineMm, heightMm: stack.shortestMm };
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
    return { fits: false, reason: "This text is wider than the space available. Try a smaller size or shorter text." };
  }
  if (measured.heightMm > box.heightMm) {
    return { fits: false, reason: "This text is taller than the shortest book. Try a smaller size or fewer lines." };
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
