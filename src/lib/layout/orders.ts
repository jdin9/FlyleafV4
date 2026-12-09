/**
 * Orders (SPEC §2.1, §3.3, §7): the price of a design, the agreements a customer ticks at checkout,
 * where we can ship, and the steps an order goes through. Pure, so the designer, the checkout
 * route and the admin pages all agree.
 */
import type { Book } from "./books";
import { choosePaper, flatCoverSize, type PaperSize } from "./paper";
import { priceOrder, type PriceBreakdown } from "./pricing";
import { COUNTRY_CODES, countryName, shippingFor } from "./shipping";
import type { SiteSettings } from "./siteSettings";
import { computeStack, type Arrangement } from "./stack";

export type Quote = { ok: true; papers: PaperSize[]; price: PriceBreakdown; shippingCents: number } | { ok: false; problem: string };

/** The paper each book prints on, with the admin's current sizes. */
export function papersFor(books: Book[], arrangement: Arrangement, site: SiteSettings): { ok: true; papers: PaperSize[] } | { ok: false; problem: string } {
  const stack = computeStack(books, site.layout, arrangement);
  const papers: PaperSize[] = [];
  for (const spine of stack.spines) {
    const choice = choosePaper(flatCoverSize(spine), site.papers, site.layout);
    if (!choice) return { ok: false, problem: `Book ${spine.index + 1} is too big for any paper size we print on right now.` };
    papers.push(choice.paper);
  }
  return { ok: true, papers };
}

/** The full price of a printed order shipped to `country`. */
export function quotePrinted(books: Book[], arrangement: Arrangement, site: SiteSettings, country: string): Quote {
  const papers = papersFor(books, arrangement, site);
  if (!papers.ok) return papers;
  const shippingCents = canShipTo(country, site) ? shippingFor(country, site.shipping) : null;
  if (shippingCents === null) return { ok: false, problem: "We don't ship to that country yet." };
  return { ok: true, papers: papers.papers, price: priceOrder("printed", papers.papers, site.pricing, shippingCents), shippingCents };
}

/**
 * Countries Stripe Checkout can't take a shipping address for: the ISO countries missing from
 * `shipping_address_collection.allowed_countries` (Stripe API 2026-11-18). We never offer them.
 */
export const STRIPE_NO_SHIPPING = new Set(["AS", "CC", "CU", "CX", "FM", "HM", "IR", "KP", "MH", "MP", "NF", "PW", "SY", "UM", "VI"]);

export function canShipTo(country: string, site: SiteSettings): boolean {
  const code = country.toUpperCase();
  return COUNTRY_CODES.includes(code) && !STRIPE_NO_SHIPPING.has(code) && shippingFor(code, site.shipping) !== null;
}

/** Every country a customer can pick at checkout: the admin's listed ones first, then the rest A to Z. */
export function shippingCountries(site: SiteSettings): string[] {
  const listed = site.shipping.rates.map((rate) => rate.country).filter((code) => canShipTo(code, site));
  if (site.shipping.everywhereElseCents === null) return listed;
  const rest = COUNTRY_CODES.filter((code) => !listed.includes(code) && canShipTo(code, site));
  return [...listed, ...rest.sort((a, b) => countryName(a).localeCompare(countryName(b), "en"))];
}

// --- Agreements ---------------------------------------------------------------------------------

export type AgreementKind = "measurements" | "proof" | "copyright" | "terms" | "lowres" | "inches";

/** The exact words shown next to each tick box. Saved word for word with every order. */
export const AGREEMENT_WORDING: Record<AgreementKind, string> = {
  measurements: "I measured my books and the measurements are correct. Covers made to my measurements can't be refunded.",
  proof: "I approve the proof as shown.",
  copyright:
    "My design doesn't use anyone else's copyrighted or trademarked images, logos or characters. If it uses a copyrighted book title, I'll order it as a PDF for personal use only.",
  terms: "I agree to the Terms of service and the Privacy policy.",
  lowres: "I understand this may print blurry.",
  inches: "I understand inches are not a precise unit for book covers. Small rounding errors can make my covers fit badly, and I accept that risk.",
};

/**
 * The agreements this order needs. The low-resolution and inches ones are ticked in the designer
 * where the warning appears; the rest at checkout.
 */
export function requiredAgreements(options: { lowRes: boolean; inches: boolean }): AgreementKind[] {
  return ["measurements", "proof", "copyright", "terms", ...(options.lowRes ? (["lowres"] as const) : []), ...(options.inches ? (["inches"] as const) : [])];
}

// --- Order steps ---------------------------------------------------------------------------------

export type OrderStatus =
  | "awaiting_payment"
  | "needs_review"
  | "new"
  | "printing"
  | "packed"
  | "shipped"
  | "declined"
  | "cancelled"
  | "payment_failed";

export const ORDER_STATUS_LABELS: Record<OrderStatus, { admin: string; customer: string }> = {
  awaiting_payment: { admin: "Awaiting payment", customer: "Waiting for payment" },
  needs_review: { admin: "Needs review", customer: "Paid · being checked" },
  new: { admin: "New (approved)", customer: "Approved · waiting to print" },
  printing: { admin: "Printing", customer: "Being printed" },
  packed: { admin: "Packed", customer: "Packed" },
  shipped: { admin: "Shipped", customer: "Shipped" },
  declined: { admin: "Declined · refunded", customer: "Couldn't be printed · refunded" },
  cancelled: { admin: "Cancelled (not paid)", customer: "Cancelled" },
  payment_failed: { admin: "Payment failed", customer: "Payment didn't go through" },
};

/** What the admin can move an order to next, from where it is now. */
export const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus[]>> = {
  needs_review: ["new", "declined"],
  new: ["printing", "declined"],
  printing: ["packed"],
  packed: ["shipped"],
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && value in ORDER_STATUS_LABELS;
}

/** "#1042" */
export const orderLabel = (number: number) => `#${number}`;

// --- Declining an order ------------------------------------------------------------------------

export type DeclineReason = "copyright_title" | "copyright_image" | "low_quality" | "measurements" | "layout" | "other";

/** Why the admin can't print an order: a short label for the admin, and the sentence the customer reads. */
export const DECLINE_REASONS: Record<DeclineReason, { label: string; customer: string | null }> = {
  copyright_title: { label: "Copyrighted or trademarked title", customer: "it uses a copyrighted or trademarked book title, which we can't print." },
  copyright_image: {
    label: "Copyrighted images, logos or characters",
    customer: "the picture uses copyrighted or trademarked images, logos or characters, which we can't print.",
  },
  low_quality: { label: "Picture quality too low", customer: "the picture's resolution is too low to print sharply at this size." },
  measurements: { label: "Measurements look wrong", customer: "some of the book measurements look unlikely, and we didn't want to print covers that won't fit." },
  layout: { label: "Text or design won't print well", customer: "parts of the text or design wouldn't print well on the covers." },
  other: { label: "Other (explain in the message)", customer: null },
};

export function isDeclineReason(value: unknown): value is DeclineReason {
  return typeof value === "string" && value in DECLINE_REASONS;
}
