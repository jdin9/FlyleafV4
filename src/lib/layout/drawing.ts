/**
 * Everything that gets drawn, as plain shapes in millimetres, so the screen preview (SVG) and the
 * print file (PDF) are made from one list and can't disagree.
 *
 * Two coordinate systems appear here:
 *  - scene: view coordinates drawn the SVG way, y pointing down. A view point (x, y) is at (x, -y).
 *  - sheet: the printed page, origin at its top-left corner, y pointing down.
 * Shapes that belong to the design carry a `transform` matrix that maps scene onto sheet.
 */
import { imageRect, type ImageSize, type Placement } from "./artwork";
import type { LayoutSettings } from "./settings";
import { coverRegion, pointToView, printedRegion, textRegion, toView, type PlacedSpine, type Product, type Rect, type Stack } from "./stack";
import { spineTextAngle, type SpineTextAnchor, type SpineTextDirection, type TextAlign } from "./text";
import { LABEL_PADDING_MM, type SheetLayout } from "./paper";

/** Space between lines of text, as a multiple of the font size. */
export const LINE_HEIGHT = 1.2;
/** Spine text sits at least this far from the bottom and top of each book. */
export const SPINE_TEXT_INSET_MM = 12;
/** Keeps text written across a spine off the very edges of the spine. */
export const SPINE_EDGE_MM = 1;
/** The text border sits this far inside the edge of the text area, so it never lands on a cut edge. */
export const TEXT_BORDER_INSET_MM = 1;
export const TEXT_BORDER_WIDTH_MM = 0.5;
/** Far enough past a book's covers to be off any sheet, so a full cover's picture runs off the paper's sides. */
const OFF_THE_PAPER_MM = 2000;
export const FOLD_MARK_COLOR = "#3ecf8e";
export const FOLD_MARK_WIDTH_MM = 0.6;

/** A title ready to draw: its lines, size, and centre in view coordinates. */
export type TitleBlock = {
  lines: string[];
  sizeMm: number;
  center: { xMm: number; yMm: number };
  /** Width of the widest line, so lines can line up left or right within the block. */
  widthMm: number;
  align: TextAlign;
};

/** The text part of a design, with lines already wrapped (wrapping needs real font measurements). */
export type TextDesign = {
  title: TitleBlock | null;
  /** The lines on each spine, in book order. */
  spineLines: string[][];
  spineSizeMm: number;
  spineDirection: SpineTextDirection;
  spineAlign: TextAlign;
  /** Which edge of each spine's text block sits on the shared line. */
  spineAnchor: SpineTextAnchor;
  /** The shared line, in book coordinates (mm up the books), from `spineTextLine`. */
  spineLineMm: number;
};

export type TextAnchor = "start" | "middle" | "end";

/** One line of text in scene coordinates, vertically centred on (x, y), turned `angle` degrees clockwise about that point. */
export type TextLine = {
  text: string;
  x: number;
  y: number;
  sizeMm: number;
  anchor: TextAnchor;
  angle: number;
  /** The book this is spine text for, or null for the title. */
  spine: number | null;
};

const ANCHOR: Record<TextAlign, TextAnchor> = { left: "start", center: "middle", right: "end" };

/** Every line of text in the design, in scene coordinates. */
export function sceneTextLines(stack: Stack, design: TextDesign): TextLine[] {
  const result: TextLine[] = [];
  const orientation = stack.arrangement.orientation;
  const { title } = design;

  if (title) {
    const x =
      title.align === "left"
        ? title.center.xMm - title.widthMm / 2
        : title.align === "right"
          ? title.center.xMm + title.widthMm / 2
          : title.center.xMm;
    title.lines.forEach((line, index) => {
      const offset = ((title.lines.length - 1) / 2 - index) * title.sizeMm * LINE_HEIGHT;
      if (line === "") return;
      result.push({ text: line, x, y: -(title.center.yMm + offset), sizeMm: title.sizeMm, anchor: ANCHOR[title.align], angle: 0, spine: null });
    });
  }

  const direction = design.spineDirection;
  const angle = spineTextAngle(orientation, direction);
  const lineMm = design.spineSizeMm * LINE_HEIGHT;
  const along = design.spineLineMm;
  const position = design.spineAnchor;

  stack.spines.forEach((spine, index) => {
    const lines = design.spineLines[index] ?? [];
    if (!lines.some((line) => line !== "")) return;
    const middle = (spine.leftMm + spine.rightMm) / 2;
    const push = (text: string, xMm: number, yMm: number, anchor: TextAnchor) => {
      const point = pointToView({ xMm, yMm }, orientation);
      result.push({ text, x: point.xMm, y: -point.yMm, sizeMm: design.spineSizeMm, anchor, angle, spine: spine.index });
    };

    if (direction !== "across") {
      // Along the spine: each line lines up on the shared line by its top, middle or bottom end, and the
      // lines sit side by side across the spine, the first on the right when reading downward.
      const sign = direction === "down" ? 1 : -1;
      const anchor: TextAnchor =
        position === "middle" ? "middle" : (position === "bottom") === (direction === "down") ? "end" : "start";
      lines.forEach((line, lineIndex) => push(line, middle + sign * ((lines.length - 1) / 2 - lineIndex) * lineMm, along, anchor));
      return;
    }

    // Across the spine: up to three lines, stacked up the book from the shared line.
    const x =
      design.spineAlign === "left" ? spine.leftMm + SPINE_EDGE_MM : design.spineAlign === "right" ? spine.rightMm - SPINE_EDGE_MM : middle;
    const blockMm = lines.length * lineMm;
    const blockBottom = position === "bottom" ? along : position === "top" ? along - blockMm : along - blockMm / 2;
    lines.forEach((line, lineIndex) => push(line, x, blockBottom + (lines.length - lineIndex - 0.5) * lineMm, ANCHOR[design.spineAlign]));
  });

  return result;
}

// ------------------------------------------------------------------------------------------------
// Print sheets

/** An affine transform [a b c d e f], as in SVG's matrix() and PDF's cm operator. */
export type Matrix = [number, number, number, number, number, number];
export type ClipRect = { x: number; y: number; width: number; height: number };

export type SheetShape =
  | { kind: "rect"; x: number; y: number; width: number; height: number; fill: string }
  | { kind: "image"; x: number; y: number; width: number; height: number; transform: Matrix; clip: ClipRect | null }
  | {
      kind: "text";
      line: TextLine;
      /** "cover" is the customer's chosen font; "label" is the plain font for marks and labels. */
      font: "cover" | "label";
      color: string;
      bold?: boolean;
      opacity?: number;
      letterSpacingEm?: number;
      transform: Matrix | null;
      clip: ClipRect | null;
    }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; color: string; widthMm: number; transform: Matrix | null };

export type SheetDrawing = { widthMm: number; heightMm: number; shapes: SheetShape[] };

export type SheetDesign = TextDesign & {
  product: Product;
  placement: Placement;
  image: ImageSize;
  textColor: string;
  /** Spine wrap: the plain colour of the covers past the 2 cm of picture. */
  coverColor: string;
  textBorder: boolean;
  borderColor: string;
};

export type SheetOptions = {
  /** Proofs and on-screen previews say SAMPLE across the sheet; the production file doesn't. */
  watermark: boolean;
  /** Printed in the top-left margin, e.g. "Order #1042 · Book 2 of 4". */
  label: string;
};

/** Maps the scene onto a sheet so this book's flat cover sits upright where `layoutSheet` put it. */
export function sheetTransform(stack: Stack, spine: PlacedSpine, sheet: SheetLayout): Matrix {
  const region = coverRegion(spine);
  const e = sheet.cover.x - region.left;
  const f = sheet.cover.y + region.top;
  return stack.arrangement.orientation === "standing" ? [1, 0, 0, 1, e, f] : [0, 1, -1, 0, e, f];
}

/** A rectangle in view coordinates as a scene clip rectangle. */
function sceneRect(area: Rect): ClipRect {
  return { x: area.left, y: -area.top, width: area.right - area.left, height: area.top - area.bottom };
}

/** A generous estimate of the order label's width, for the white box behind it. */
export function labelWidthMm(label: string, sizeMm: number): number {
  return label.length * sizeMm * 0.6;
}

/**
 * One book's print sheet (SPEC §6): the background, the picture, the title and this book's spine
 * text, the optional text border, fold marks in the margins, the order label and the SAMPLE mark.
 */
export function buildSheet(
  stack: Stack,
  spine: PlacedSpine,
  sheet: SheetLayout,
  settings: LayoutSettings,
  design: SheetDesign,
  options: SheetOptions,
): SheetDrawing {
  const W = sheet.sheetWidthMm;
  const H = sheet.sheetHeightMm;
  const orientation = stack.arrangement.orientation;
  const transform = sheetTransform(stack, spine, sheet);
  const shapes: SheetShape[] = [];

  // Full covers: paper the picture doesn't cover stays white. Spine wraps: the cover colour.
  shapes.push({ kind: "rect", x: 0, y: 0, width: W, height: H, fill: design.product === "fullCover" ? "#ffffff" : design.coverColor });

  // Fold marks in the margins (the cover edges and both sides of the spine), drawn under the picture
  // so they never show on top of it. Only up-and-down marks: if a sheet is trimmed to the book's
  // height, no green should show.
  const { cover } = sheet;
  const mark = (x1: number, y1: number, x2: number, y2: number) =>
    shapes.push({ kind: "line", x1, y1, x2, y2, color: FOLD_MARK_COLOR, widthMm: FOLD_MARK_WIDTH_MM, transform: null });
  for (const x of sheet.foldLinesX) {
    mark(x, 0, x, cover.y);
    mark(x, cover.y + cover.heightMm, x, H);
  }

  const art = imageRect(design.placement, design.image);
  // Full covers: the picture runs off the left and right edges of the paper (past the covers), but
  // leaves a white strip above and below for the fold marks and label.
  // Spine wraps: the picture covers the spine and 2 cm each side.
  // Either way it starts exactly at the bottom of the book and goes a little past the top
  // (`topClearanceMm`), so a sheet glued on slightly low still covers the top edge.
  const region = coverRegion(spine);
  const reach = design.product === "fullCover" ? { left: region.left - OFF_THE_PAPER_MM, right: region.right + OFF_THE_PAPER_MM } : printedRegion(spine, "spineWrap", settings);
  const pictureArea = toView({ left: reach.left, right: reach.right, bottom: region.bottom, top: region.top + settings.topClearanceMm }, orientation);
  shapes.push({
    kind: "image",
    x: art.left,
    y: -art.top,
    width: art.right - art.left,
    height: art.top - art.bottom,
    transform,
    clip: sceneRect(pictureArea),
  });

  // The title carries on 2 cm past the spine onto both covers; each sheet has only its own spine text.
  // With a text border, the title stops exactly at the middle of the border line, which sits on top.
  const area = textRegion(spine, settings);
  const inset = design.textBorder ? TEXT_BORDER_INSET_MM : 0;
  const textClip = sceneRect(toView({ ...area, left: area.left + inset, right: area.right - inset }, orientation));
  for (const line of sceneTextLines(stack, design)) {
    if (line.spine === null) shapes.push({ kind: "text", line, font: "cover", color: design.textColor, transform, clip: textClip });
    else if (line.spine === spine.index) shapes.push({ kind: "text", line, font: "cover", color: design.textColor, transform, clip: null });
  }

  if (design.textBorder) {
    // The border runs the full length of the picture, from its bottom edge to its top edge.
    const picture = pictureArea;
    const [from, to] = orientation === "standing" ? [picture.bottom, picture.top] : [-picture.right, -picture.left];
    for (const x of [area.left + inset, area.right - inset]) {
      const a = pointToView({ xMm: x, yMm: from }, orientation);
      const b = pointToView({ xMm: x, yMm: to }, orientation);
      shapes.push({ kind: "line", x1: a.xMm, y1: -a.yMm, x2: b.xMm, y2: -b.yMm, color: design.borderColor, widthMm: TEXT_BORDER_WIDTH_MM, transform });
    }
  }

  // Order label, in the top margin only, so books can't be mixed up when printing and packing.
  if (sheet.label && options.label) {
    const { x, y, sizeMm } = sheet.label;
    const pad = LABEL_PADDING_MM;
    shapes.push({ kind: "rect", x: x - pad, y: y - sizeMm / 2 - pad, width: labelWidthMm(options.label, sizeMm) + 2 * pad, height: sizeMm + 2 * pad, fill: "#ffffff" });
    shapes.push({
      kind: "text",
      line: { text: options.label, x, y, sizeMm, anchor: "start", angle: 0, spine: null },
      font: "label",
      color: "#2a1016",
      transform: null,
      clip: null,
    });
  }

  if (options.watermark) {
    shapes.push({
      kind: "text",
      line: { text: "SAMPLE", x: W / 2, y: H / 2, sizeMm: Math.min(W, H) * 0.2, anchor: "middle", angle: -18, spine: null },
      font: "label",
      color: "#ffffff",
      bold: true,
      opacity: 0.25,
      letterSpacingEm: 0.15,
      transform: null,
      clip: null,
    });
  }

  return { widthMm: W, heightMm: H, shapes };
}
