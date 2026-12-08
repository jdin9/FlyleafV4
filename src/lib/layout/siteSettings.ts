/**
 * Everything the admin can change in one object (SPEC §4, §6, §7): layout rules, paper sizes and
 * prices. Stored as JSON in the database; `normalizeSiteSettings` makes whatever is stored safe to
 * use (anything missing or broken falls back to the default), and `validateSiteSettings` explains
 * problems in plain words before the admin saves.
 */
import { DEFAULT_PAPER_SIZES, type PaperSize } from "./paper";
import { DEFAULT_PRICE_SETTINGS, type PriceSettings } from "./pricing";
import { DEFAULT_SETTINGS, type LayoutSettings } from "./settings";

export type SiteSettings = {
  layout: LayoutSettings;
  papers: PaperSize[];
  pricing: PriceSettings;
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  layout: DEFAULT_SETTINGS,
  papers: DEFAULT_PAPER_SIZES,
  pricing: DEFAULT_PRICE_SETTINGS,
};

/** Allowed range for each layout setting, with the words used in error messages. */
export const LAYOUT_LIMITS: Record<keyof LayoutSettings, { label: string; min: number; max: number }> = {
  spineGapMm: { label: "Gap between spines (mm)", min: 0, max: 10 },
  spineWrapMm: { label: "Spine wrap onto each cover (mm)", min: 5, max: 60 },
  topClearanceMm: { label: "Artwork above the tallest book (mm)", min: 0, max: 20 },
  sideClearanceMm: { label: "Artwork past the outer edges (mm)", min: 0, max: 20 },
  minDpi: { label: "Lowest sharp print resolution (DPI)", min: 72, max: 600 },
  sheetMarginMm: { label: "Blank margin around each sheet (mm)", min: 0, max: 25 },
  maxZoom: { label: "Largest zoom (times)", min: 1, max: 10 },
};

export const PRICE_LABELS: Record<keyof PriceSettings, string> = {
  baseFeeCents: "Base fee",
  packagingFeeCents: "Packaging",
  flatShippingCents: "Flat shipping",
};

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Turns stored JSON into complete settings. Missing or invalid values use the defaults. */
export function normalizeSiteSettings(raw: unknown): SiteSettings {
  const source = isObject(raw) ? raw : {};
  const layoutSource = isObject(source.layout) ? source.layout : {};
  const layout = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS) as (keyof LayoutSettings)[]) {
    const value = layoutSource[key];
    if (isNumber(value)) layout[key] = value;
  }

  const pricingSource = isObject(source.pricing) ? source.pricing : {};
  const pricing = { ...DEFAULT_PRICE_SETTINGS };
  for (const key of Object.keys(DEFAULT_PRICE_SETTINGS) as (keyof PriceSettings)[]) {
    const value = pricingSource[key];
    if (isNumber(value)) pricing[key] = Math.round(value);
  }

  let papers = DEFAULT_PAPER_SIZES;
  if (Array.isArray(source.papers)) {
    const parsed = source.papers.flatMap((item): PaperSize[] => {
      if (!isObject(item)) return [];
      const { id, name, widthMm, heightMm, printPriceCents, digitalPriceCents, active } = item;
      if (typeof id !== "string" || typeof name !== "string") return [];
      if (![widthMm, heightMm, printPriceCents, digitalPriceCents].every(isNumber)) return [];
      return [
        {
          id,
          name,
          widthMm: Math.min(widthMm as number, heightMm as number),
          heightMm: Math.max(widthMm as number, heightMm as number),
          printPriceCents: Math.round(printPriceCents as number),
          digitalPriceCents: Math.round(digitalPriceCents as number),
          active: active !== false,
        },
      ];
    });
    if (parsed.length > 0) papers = parsed;
  }

  return { layout, papers, pricing };
}

/** Plain-language problems with settings the admin is about to save. Empty when all is well. */
export function validateSiteSettings(settings: SiteSettings): string[] {
  const problems: string[] = [];
  for (const [key, limit] of Object.entries(LAYOUT_LIMITS) as [keyof LayoutSettings, (typeof LAYOUT_LIMITS)[keyof LayoutSettings]][]) {
    const value = settings.layout[key];
    if (!isNumber(value) || value < limit.min || value > limit.max) {
      problems.push(`${limit.label} must be between ${limit.min} and ${limit.max}.`);
    }
  }
  for (const [key, label] of Object.entries(PRICE_LABELS) as [keyof PriceSettings, string][]) {
    const value = settings.pricing[key];
    if (!isNumber(value) || value < 0) problems.push(`${label} can't be negative.`);
  }

  if (settings.papers.length === 0) problems.push("Add at least one paper size.");
  if (!settings.papers.some((paper) => paper.active)) problems.push("Switch on at least one paper size.");
  const ids = new Set<string>();
  settings.papers.forEach((paper, index) => {
    const which = paper.name.trim() || `Paper ${index + 1}`;
    if (paper.name.trim() === "") problems.push(`Paper ${index + 1} needs a name.`);
    if (ids.has(paper.id)) problems.push(`${which} is listed twice.`);
    ids.add(paper.id);
    if (!(paper.widthMm >= 50 && paper.heightMm >= 50 && paper.widthMm <= 2000 && paper.heightMm <= 2000)) {
      problems.push(`${which}: the size must be between 50 and 2000 mm on each side.`);
    }
    if (!(paper.printPriceCents >= 0 && paper.digitalPriceCents >= 0)) problems.push(`${which}: prices can't be negative.`);
  });
  return problems;
}

/** A short id for a new paper size, from its name ("A3 poster" → "a3-poster"), kept unique. */
export function paperIdFor(name: string, taken: string[]): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "paper";
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
}
