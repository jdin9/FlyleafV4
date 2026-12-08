/**
 * Production rules the admin can change later (SPEC §5.3, §6, §9). These are the defaults.
 */
export type LayoutSettings = {
  /** Gap drawn between neighbouring spines in previews (SPEC: admin setting, default 2 mm). */
  spineGapMm: number;
  /** How far a spine wrap continues onto each cover (SPEC: 2 cm). */
  spineWrapMm: number;
  /** The printed picture goes this far past the top of each book (wiggle room when gluing). */
  topClearanceMm: number;
  /** Artwork must reach at least this far past the outer printed edges, left and right. */
  sideClearanceMm: number;
  /** Below this print resolution the customer must accept a "may print blurry" warning. */
  minDpi: number;
  /** Space kept clear around the cover on each sheet (printer edge and the order number). */
  sheetMarginMm: number;
  /** Customers can zoom artwork up to this many times larger than the smallest size that covers everything. */
  maxZoom: number;
};

export const DEFAULT_SETTINGS: LayoutSettings = {
  spineGapMm: 2,
  spineWrapMm: 20,
  topClearanceMm: 2,
  sideClearanceMm: 0,
  minDpi: 300,
  sheetMarginMm: 6,
  maxZoom: 4,
};
