/**
 * Measures text in millimetres using the browser's real font metrics, so the layout engine's
 * fit rules (src/lib/layout/text.ts) can be checked on screen.
 */
import { spineLineBox, type Box, type SpineTextDirection } from "@/lib/layout";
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

/** Space a single line of spine text takes up on the spine, in book coordinates, for its direction. */
export function measureSpineLineMm(text: string, font: CoverFont, sizeMm: number, direction: SpineTextDirection): Box {
  return spineLineBox({ lengthMm: measureLineMm(text, font, sizeMm), thicknessMm: sizeMm * LINE_HEIGHT }, direction);
}

export const MM_PER_POINT = 25.4 / 72;

export function mmToPoints(mm: number): number {
  return mm / MM_PER_POINT;
}
