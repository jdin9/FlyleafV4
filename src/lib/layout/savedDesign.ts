/**
 * A saved design (SPEC §5.7): everything the customer set in the designer, stored as one JSON
 * document in `saved_designs.design`. `readSavedDesign` is forgiving: anything missing or broken
 * falls back to the designer's defaults, so old saves keep opening as the designer grows.
 */
import type { Placement } from "./artwork";
import type { Arrangement, Product } from "./stack";
import type { SpineTextAnchor, SpineTextDirection, SpineTextMode, TextAlign } from "./text";
import type { Unit } from "./units";

export const SAVED_DESIGN_VERSION = 1;
export const DESIGN_NAME_MAX = 80;

export type SavedBook = { heightMm: number; spineMm: number; coverMm: number; isbn: string; customText: string };

export type SavedDesign = {
  version: number;
  unit: Unit;
  inchesAccepted: boolean;
  books: SavedBook[];
  product: Product;
  arrangement: Arrangement;
  /** The customer's picture in storage, or null for the built-in sample. */
  artwork: { path: string; name: string; widthPx: number; heightPx: number } | null;
  /** Where the picture sits; null means "centred, as small as it can be". */
  placement: Placement | null;
  lowResAccepted: boolean;
  fontKey: string;
  textColor: string;
  title: { text: string; sizeMm: number; positionPct: number; align: TextAlign; rowAlign: TextAlign };
  spine: { mode: SpineTextMode; sizeMm: number; direction: SpineTextDirection; align: TextAlign; anchor: SpineTextAnchor; positionPct: number };
  textBorder: boolean;
  borderColor: string;
  coverColor: string;
};

/** What a brand-new design starts as (the stakeholder's sample set). */
export const DEFAULT_SAVED_DESIGN: SavedDesign = {
  version: SAVED_DESIGN_VERSION,
  unit: "mm",
  inchesAccepted: false,
  books: [42.5, 40, 47.5, 22.5].map((spineMm) => ({ heightMm: 235, spineMm, coverMm: 150, isbn: "", customText: "" })),
  product: "fullCover",
  arrangement: { orientation: "standing", align: "right" },
  artwork: null,
  placement: null,
  lowResAccepted: false,
  fontKey: "playfair",
  textColor: "#f3e8de",
  title: { text: "", sizeMm: 12, positionPct: 55, align: "center", rowAlign: "center" },
  spine: { mode: "roman", sizeMm: 7, direction: "across", align: "center", anchor: "bottom", positionPct: 0 },
  textBorder: true,
  borderColor: "#d6ad6b",
  coverColor: "#3a1420",
};

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const num = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
const bool = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
const text = (value: unknown, fallback: string, max = 500) => (typeof value === "string" ? value.slice(0, max) : fallback);
const color = (value: unknown, fallback: string) => (typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback);
const pick = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  typeof value === "string" && options.includes(value as T) ? (value as T) : fallback;
const obj = (value: unknown) => (isObject(value) ? value : {});
const ALIGNS = ["left", "center", "right"] as const;

/** Reads a stored design, filling anything missing or broken with the defaults. */
export function readSavedDesign(raw: unknown): SavedDesign {
  const d = obj(raw);
  const D = DEFAULT_SAVED_DESIGN;

  const books = (Array.isArray(d.books) ? d.books : []).slice(0, 200).flatMap((item): SavedBook[] => {
    if (!isObject(item)) return [];
    return [
      {
        heightMm: num(item.heightMm, Number.NaN),
        spineMm: num(item.spineMm, Number.NaN),
        coverMm: num(item.coverMm, Number.NaN),
        isbn: text(item.isbn, "", 20),
        customText: text(item.customText, "", 200),
      },
    ];
  });

  const a = d.artwork;
  const artwork =
    isObject(a) && typeof a.path === "string" && a.path !== "" && num(a.widthPx, 0) > 0 && num(a.heightPx, 0) > 0
      ? { path: a.path, name: text(a.name, "Your picture", 200), widthPx: num(a.widthPx, 0), heightPx: num(a.heightPx, 0) }
      : null;

  const p = d.placement;
  const placement =
    isObject(p) && num(p.mmPerPx, 0) > 0 && Number.isFinite(p.centerXMm) && Number.isFinite(p.centerYMm)
      ? { mmPerPx: num(p.mmPerPx, 0), centerXMm: num(p.centerXMm, 0), centerYMm: num(p.centerYMm, 0) }
      : null;

  const arrangement = obj(d.arrangement);
  const title = obj(d.title);
  const spine = obj(d.spine);

  return {
    version: SAVED_DESIGN_VERSION,
    unit: pick(d.unit, ["mm", "in"] as const, D.unit),
    inchesAccepted: bool(d.inchesAccepted, D.inchesAccepted),
    books: books.length > 0 ? books : D.books,
    product: pick(d.product, ["fullCover", "spineWrap"] as const, D.product),
    arrangement: {
      orientation: pick(arrangement.orientation, ["standing", "stacked"] as const, D.arrangement.orientation),
      align: pick(arrangement.align, ALIGNS, D.arrangement.align),
    },
    artwork,
    // A placement only makes sense for the picture it was made for.
    placement: artwork ? placement : null,
    lowResAccepted: bool(d.lowResAccepted, D.lowResAccepted),
    fontKey: text(d.fontKey, D.fontKey, 40),
    textColor: color(d.textColor, D.textColor),
    title: {
      text: text(title.text, D.title.text),
      sizeMm: num(title.sizeMm, D.title.sizeMm),
      positionPct: num(title.positionPct, D.title.positionPct),
      align: pick(title.align, ALIGNS, D.title.align),
      rowAlign: pick(title.rowAlign, ALIGNS, D.title.rowAlign),
    },
    spine: {
      mode: pick(spine.mode, ["none", "custom", "title", "number", "roman"] as const, D.spine.mode),
      sizeMm: num(spine.sizeMm, D.spine.sizeMm),
      direction: pick(spine.direction, ["down", "up", "across"] as const, D.spine.direction),
      align: pick(spine.align, ALIGNS, D.spine.align),
      anchor: pick(spine.anchor, ["top", "middle", "bottom"] as const, D.spine.anchor),
      positionPct: num(spine.positionPct, D.spine.positionPct),
    },
    textBorder: bool(d.textBorder, D.textBorder),
    borderColor: color(d.borderColor, D.borderColor),
    coverColor: color(d.coverColor, D.coverColor),
  };
}

/** A design name, tidied; empty when the customer hasn't typed one. */
export function cleanDesignName(name: string): string {
  return name.replace(/\s+/g, " ").trim().slice(0, DESIGN_NAME_MAX);
}
