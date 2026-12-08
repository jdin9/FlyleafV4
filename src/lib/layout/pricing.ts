/**
 * The one price formula used everywhere (SPEC §7). Money is whole cents (CAD) to avoid rounding errors.
 *
 *   Printed order = base fee + packaging fee + Σ print price of each sheet + shipping
 *   PDF order     = base fee + Σ digital price of each sheet
 */
import type { PaperSize } from "./paper";

export type Delivery = "printed" | "pdf";

export type PriceSettings = {
  baseFeeCents: number;
  packagingFeeCents: number;
};

export const DEFAULT_PRICE_SETTINGS: PriceSettings = {
  baseFeeCents: 1500,
  packagingFeeCents: 300,
};

export type PriceLine = { label: string; cents: number };
export type PriceBreakdown = { lines: PriceLine[]; totalCents: number };

export function priceOrder(
  delivery: Delivery,
  sheets: PaperSize[],
  settings: PriceSettings,
  /** From `shippingFor` (src/lib/layout/shipping.ts); ignored for PDF orders. */
  shippingCents = 0,
): PriceBreakdown {
  const lines: PriceLine[] = [{ label: "Base fee", cents: settings.baseFeeCents }];
  if (delivery === "printed") lines.push({ label: "Packaging", cents: settings.packagingFeeCents });

  const counts = new Map<string, { paper: PaperSize; count: number }>();
  for (const paper of sheets) {
    const entry = counts.get(paper.id) ?? { paper, count: 0 };
    entry.count += 1;
    counts.set(paper.id, entry);
  }
  for (const { paper, count } of counts.values()) {
    const each = delivery === "printed" ? paper.printPriceCents : paper.digitalPriceCents;
    lines.push({ label: `${count} × ${paper.name} ${count === 1 ? "sheet" : "sheets"}`, cents: each * count });
  }

  if (delivery === "printed") lines.push({ label: "Shipping", cents: shippingCents });
  return { lines, totalCents: lines.reduce((sum, line) => sum + line.cents, 0) };
}

/** "$12.50" style, in Canadian dollars. */
export function formatCad(cents: number): string {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(cents / 100);
}
