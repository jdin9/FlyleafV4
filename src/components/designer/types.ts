import type { Book } from "@/lib/layout";

export type DesignerBook = Book & {
  id: number;
  isbn: string;
  /** Text for this spine when the spine text mode is "custom". */
  customText: string;
};

export type Artwork = {
  url: string;
  widthPx: number;
  heightPx: number;
  name: string;
  /** The built-in sample: print-quality checks don't apply. */
  isSample: boolean;
};

export type TitleSettings = {
  text: string;
  sizeMm: number;
  /** 0 = as low as possible, 100 = as high as possible, within the shortest book. */
  positionPct: number;
};
