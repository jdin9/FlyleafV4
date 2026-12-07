/**
 * Measures text in millimetres using the browser's real font metrics, so the layout engine's
 * fit rules (src/lib/layout/text.ts) can be checked on screen.
 */
import { SPINE_MAX_LINES, wrapText, type Box, type SpineTextDirection } from "@/lib/layout";
import type { CoverFont } from "./fonts";

export const LINE_HEIGHT = 1.2;

let context: CanvasRenderingContext2D | null = null;

function getContext(): CanvasRenderingContext2D | null {
  if (typeof document === "undefined") return null;
  context ??= document.createElement("canvas").getContext("2d");
  return context;
}

/** Width of one line of text at a font size given in millimetres. */
export function measureLineMm(text: string, font: CoverFont, sizeMm: number): number {
  const ctx = getContext();
  if (!ctx) return text.length * sizeMm * 0.6;
  ctx.font = `${font.weight} 100px ${font.family}`;
  return (ctx.measureText(text).width / 100) * sizeMm;
}

/** Size of a block of (possibly multi-line) text, lying flat. */
export function measureBlockMm(text: string, font: CoverFont, sizeMm: number): Box {
  const lines = text.split("\n");
  return {
    widthMm: Math.max(...lines.map((line) => measureLineMm(line, font, sizeMm))),
    heightMm: lines.length * sizeMm * LINE_HEIGHT,
  };
}

/** Text broken into lines, and the space the block takes up. `lines` is null if it can't be wrapped to fit. */
export type MeasuredText = { lines: string[] | null; box: Box };

const TOO_WIDE: Box = { widthMm: Infinity, heightMm: Infinity };

/** The large title, wrapped onto as many lines as it needs to fit `maxWidthMm`. */
export function measureTitleMm(text: string, font: CoverFont, sizeMm: number, maxWidthMm: number): MeasuredText {
  const lines = wrapText(text, maxWidthMm, (line) => measureLineMm(line, font, sizeMm));
  if (!lines) return { lines: null, box: TOO_WIDE };
  return { lines, box: measureBlockMm(lines.join("\n"), font, sizeMm) };
}

/**
 * Spine text and the space it takes up on the spine, in book coordinates. It wraps onto up to three
 * lines: across the spine it wraps at the spine's width and the lines stack up the book; along the
 * spine it wraps at the book's length and the lines sit side by side across the spine.
 * `space` is the room available on the spine (width across it, height along it).
 */
export function measureSpineTextMm(
  text: string,
  font: CoverFont,
  sizeMm: number,
  direction: SpineTextDirection,
  space: Box,
): MeasuredText {
  const across = direction === "across";
  const lines = wrapText(text, across ? space.widthMm : space.heightMm, (line) => measureLineMm(line, font, sizeMm), SPINE_MAX_LINES);
  if (!lines) return { lines: null, box: TOO_WIDE };
  const longest = Math.max(...lines.map((line) => measureLineMm(line, font, sizeMm)));
  const stackMm = lines.length * sizeMm * LINE_HEIGHT;
  return { lines, box: across ? { widthMm: longest, heightMm: stackMm } : { widthMm: stackMm, heightMm: longest } };
}

export const MM_PER_POINT = 25.4 / 72;

export function mmToPoints(mm: number): number {
  return mm / MM_PER_POINT;
}
