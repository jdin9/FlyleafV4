/**
 * Print sheets: choosing the paper for each book and laying the cover out on it (SPEC §6).
 * One cover per sheet. Leftover paper is filled with the customer's chosen colour.
 */
import type { LayoutSettings } from "./settings";
import type { PlacedSpine } from "./stack";

export type PaperSize = {
  id: string;
  name: string;
  /** Short side. */
  widthMm: number;
  /** Long side. */
  heightMm: number;
  printPriceCents: number;
  digitalPriceCents: number;
  /** Switched off sizes are never chosen (e.g. only Letter while testing on a home printer). */
  active: boolean;
};

/** Starting list (the print shop goes up to 12×18"); the admin manages the real one. Prices are placeholders. */
export const DEFAULT_PAPER_SIZES: PaperSize[] = [
  { id: "letter", name: 'Letter 8.5×11"', widthMm: 215.9, heightMm: 279.4, printPriceCents: 400, digitalPriceCents: 300, active: true },
  { id: "legal", name: 'Legal 8.5×14"', widthMm: 215.9, heightMm: 355.6, printPriceCents: 500, digitalPriceCents: 300, active: true },
  { id: "tabloid", name: 'Tabloid 11×17"', widthMm: 279.4, heightMm: 431.8, printPriceCents: 700, digitalPriceCents: 400, active: true },
  { id: "12x18", name: '12×18"', widthMm: 304.8, heightMm: 457.2, printPriceCents: 900, digitalPriceCents: 400, active: true },
];

/**
 * Size of one printed cover laid flat: back cover + spine + front cover. The same for both products:
 * a spine wrap still wraps the whole book, with plain coloured covers beyond the 2 cm of artwork.
 */
export function flatCoverSize(spine: PlacedSpine) {
  return {
    widthMm: spine.spineMm + 2 * spine.coverMm,
    heightMm: spine.heightMm,
  };
}

export type PaperChoice = {
  paper: PaperSize;
  /** Sheet as it is used: width is the horizontal side under the cover. */
  sheetWidthMm: number;
  sheetHeightMm: number;
};

/**
 * Smallest active paper size that holds the cover plus margins, turning the sheet sideways if
 * needed. Returns null when nothing is big enough, so the customer can be told before checkout.
 */
export function choosePaper(
  cover: { widthMm: number; heightMm: number },
  papers: PaperSize[],
  settings: LayoutSettings,
): PaperChoice | null {
  const needWidth = cover.widthMm + 2 * settings.sheetMarginMm;
  const needHeight = cover.heightMm + 2 * settings.sheetMarginMm;
  const options: PaperChoice[] = [];
  for (const paper of papers.filter((p) => p.active)) {
    const orientations = [
      { sheetWidthMm: paper.heightMm, sheetHeightMm: paper.widthMm },
      { sheetWidthMm: paper.widthMm, sheetHeightMm: paper.heightMm },
    ];
    const fitting = orientations.find((o) => o.sheetWidthMm >= needWidth && o.sheetHeightMm >= needHeight);
    if (fitting) options.push({ paper, ...fitting });
  }
  options.sort((a, b) => a.paper.widthMm * a.paper.heightMm - b.paper.widthMm * b.paper.heightMm);
  return options[0] ?? null;
}

/**
 * Where everything goes on one sheet. Sheet coordinates are mm from the sheet's top-left corner,
 * y increasing downward (as in PDFs drawn top-down and on screen).
 */
export type SheetLayout = PaperChoice & {
  /** The printed cover, centred on the sheet. Everything outside it gets the fill colour. */
  cover: { x: number; y: number; widthMm: number; heightMm: number };
  /** Vertical green fold lines, left to right: back cover edge, spine left, spine right, front cover edge. */
  foldLinesX: number[];
  /** Top and bottom of the book. Not drawn (a trimmed sheet would show green), but kept for checks. */
  foldLinesY: number[];
  /**
   * The order and book number, in the top margin only, never on the cover: (x, y) is the left end of
   * the text, centred vertically. Null when the margin is too thin for readable text.
   */
  label: { x: number; y: number; sizeMm: number } | null;
};

export function layoutSheet(spine: PlacedSpine, choice: PaperChoice, settings: LayoutSettings): SheetLayout {
  const size = flatCoverSize(spine);
  const side = spine.coverMm;
  const x = (choice.sheetWidthMm - size.widthMm) / 2;
  const y = (choice.sheetHeightMm - size.heightMm) / 2;
  return {
    ...choice,
    cover: { x, y, widthMm: size.widthMm, heightMm: size.heightMm },
    foldLinesX: [x, x + side, x + side + spine.spineMm, x + size.widthMm],
    foldLinesY: [y, y + size.heightMm],
    // The picture reaches a little above the cover, so the label keeps below that line.
    label: labelPlace(x, y - settings.topClearanceMm),
  };
}


/** Largest and smallest label text, and the white space kept around it. */
export const LABEL_MAX_SIZE_MM = 3.5;
export const LABEL_MIN_SIZE_MM = 1.5;
export const LABEL_PADDING_MM = 0.6;

/**
 * The label sits in the top margin, starting a little past the back cover's left edge (so it
 * clears the fold mark there), sized to fit the margin with room to spare.
 */
function labelPlace(coverX: number, spaceMm: number): SheetLayout["label"] {
  const sizeMm = Math.min(LABEL_MAX_SIZE_MM, spaceMm - 2 * LABEL_PADDING_MM - 1);
  if (sizeMm < LABEL_MIN_SIZE_MM) return null;
  return { x: coverX + 3, y: spaceMm / 2, sizeMm };
}
