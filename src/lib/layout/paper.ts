/**
 * Print sheets: choosing the paper for each book and laying the cover out on it (SPEC §6).
 * One cover per sheet. Leftover paper is filled with the customer's chosen colour.
 */
import type { LayoutSettings } from "./settings";
import { sideExtentMm, type PlacedSpine, type Product } from "./stack";

export type PaperSize = {
  id: string;
  name: string;
  /** Short side. */
  widthMm: number;
  /** Long side. */
  heightMm: number;
  printPriceCents: number;
  digitalPriceCents: number;
};

/** Starting list; the admin manages the real one. Prices are placeholders. */
export const DEFAULT_PAPER_SIZES: PaperSize[] = [
  { id: "letter", name: 'Letter 8.5×11"', widthMm: 215.9, heightMm: 279.4, printPriceCents: 400, digitalPriceCents: 300 },
  { id: "legal", name: 'Legal 8.5×14"', widthMm: 215.9, heightMm: 355.6, printPriceCents: 500, digitalPriceCents: 300 },
  { id: "tabloid", name: 'Tabloid 11×17"', widthMm: 279.4, heightMm: 431.8, printPriceCents: 700, digitalPriceCents: 400 },
  { id: "arch-b", name: '12×18"', widthMm: 304.8, heightMm: 457.2, printPriceCents: 900, digitalPriceCents: 400 },
  { id: "super-b", name: 'Super B 13×19"', widthMm: 330.2, heightMm: 482.6, printPriceCents: 1100, digitalPriceCents: 500 },
];

/** Size of one printed cover laid flat: back cover + spine + front cover (or the spine wrap strip). */
export function flatCoverSize(spine: PlacedSpine, product: Product, settings: LayoutSettings) {
  return {
    widthMm: spine.spineMm + 2 * sideExtentMm(spine, product, settings),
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
  for (const paper of papers) {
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
  /** Horizontal green fold lines: top and bottom of the book. */
  foldLinesY: number[];
  /** Top-left corner reserved for the order and book number. */
  labelAnchor: { x: number; y: number };
};

export function layoutSheet(
  spine: PlacedSpine,
  product: Product,
  choice: PaperChoice,
  settings: LayoutSettings,
): SheetLayout {
  const size = flatCoverSize(spine, product, settings);
  const side = sideExtentMm(spine, product, settings);
  const x = (choice.sheetWidthMm - size.widthMm) / 2;
  const y = (choice.sheetHeightMm - size.heightMm) / 2;
  return {
    ...choice,
    cover: { x, y, widthMm: size.widthMm, heightMm: size.heightMm },
    foldLinesX: [x, x + side, x + side + spine.spineMm, x + size.widthMm],
    foldLinesY: [y, y + size.heightMm],
    labelAnchor: { x: settings.sheetMarginMm, y: settings.sheetMarginMm },
  };
}

