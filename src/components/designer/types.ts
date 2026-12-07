import type { Book, TextAlign } from "@/lib/layout";

export type DesignerBook = Book & {
  id: number;
  isbn: string;
  /** Text for this spine when the spine text mode is "custom". */
  customText: string;
};

export type Artwork = {
  /** The original file, kept full size for printing. */
  url: string;
  /** A lighter copy for the screen (at most a few thousand pixels), so dragging stays smooth. */
  previewUrl: string;
  widthPx: number;
  heightPx: number;
  name: string;
  /** The built-in sample: print-quality checks don't apply. */
  isSample: boolean;
};

export type TitleSettings = {
  text: string;
  sizeMm: number;
  /** 0 = towards the bottom of the books, 100 = towards the top (left when stacked). */
  positionPct: number;
  /** How the title's lines line up with each other. */
  align: TextAlign;
  /** Where the title sits along the row of books (first book's end, middle, last book's end). */
  rowAlign: TextAlign;
};

/** A title ready to draw: its lines, size, and centre in view coordinates. */
export type TitleBlock = {
  lines: string[];
  sizeMm: number;
  center: { xMm: number; yMm: number };
  /** Width of the widest line, so lines can line up left or right within the block. */
  widthMm: number;
  align: TextAlign;
};
