import { describe, expect, it } from "vitest";
import { DEFAULT_SITE_SETTINGS, canShipTo, quotePrinted, requiredAgreements, shippingCountries, type SiteSettings } from "./index";

const books = [42.5, 40, 47.5, 22.5].map((spineMm) => ({ heightMm: 235, spineMm, coverMm: 150 }));
const arrangement = { orientation: "standing", align: "right" } as const;

describe("order quotes", () => {
  it("prices a printed order with the shipping for the chosen country", () => {
    const site: SiteSettings = { ...DEFAULT_SITE_SETTINGS, shipping: { rates: [{ country: "CA", cents: 1200 }], everywhereElseCents: 2500 } };
    const ca = quotePrinted(books, arrangement, site, "CA");
    const us = quotePrinted(books, arrangement, site, "US");
    expect(ca.ok && us.ok).toBe(true);
    if (!ca.ok || !us.ok) return;
    expect(ca.shippingCents).toBe(1200);
    expect(us.price.totalCents - ca.price.totalCents).toBe(1300);
    expect(ca.papers).toHaveLength(4);
    expect(ca.price.lines.at(-1)).toEqual({ label: "Shipping", cents: 1200 });
  });

  it("refuses countries we don't ship to, and ones Stripe can't take", () => {
    const site: SiteSettings = { ...DEFAULT_SITE_SETTINGS, shipping: { rates: [{ country: "CA", cents: 1200 }], everywhereElseCents: null } };
    expect(quotePrinted(books, arrangement, site, "US").ok).toBe(false);
    expect(shippingCountries(site)).toEqual(["CA"]);
    const everywhere: SiteSettings = { ...site, shipping: { ...site.shipping, everywhereElseCents: 2000 } };
    expect(canShipTo("CU", everywhere)).toBe(false);
    expect(canShipTo("XX", everywhere)).toBe(false);
    expect(shippingCountries(everywhere)[0]).toBe("CA");
    expect(shippingCountries(everywhere)).toContain("US");
  });

  it("says when a book is too big for every active paper", () => {
    const site: SiteSettings = { ...DEFAULT_SITE_SETTINGS, papers: DEFAULT_SITE_SETTINGS.papers.map((p) => ({ ...p, active: p.id === "letter" })) };
    const quote = quotePrinted([{ heightMm: 300, spineMm: 30, coverMm: 200 }], arrangement, site, "CA");
    expect(quote).toEqual({ ok: false, problem: "Book 1 is too big for any paper size we print on right now." });
  });
});

describe("agreements", () => {
  it("adds the low-resolution and inches promises only when they apply", () => {
    expect(requiredAgreements({ lowRes: false, inches: false })).toEqual(["measurements", "proof", "copyright", "terms"]);
    expect(requiredAgreements({ lowRes: true, inches: true })).toEqual(["measurements", "proof", "copyright", "terms", "lowres", "inches"]);
  });
});

import { DEFAULT_PROTECTED_NAMES, findProtectedNames, normalizeProtectedNames, normalizeSiteSettings } from "./index";

describe("protected names", () => {
  it("finds whole names, ignoring case, accents and punctuation", () => {
    expect(findProtectedNames(["harry  potter and the", "I"], DEFAULT_PROTECTED_NAMES)).toEqual(["Harry Potter"]);
    expect(findProtectedNames(["POKEMON: Red"], DEFAULT_PROTECTED_NAMES)).toEqual(["Pokémon"]);
    expect(findProtectedNames(["Spider man"], DEFAULT_PROTECTED_NAMES)).toEqual(["Spider-Man"]);
  });

  it("doesn't match inside other words", () => {
    expect(findProtectedNames(["Dunes of the desert", "Marvellous tales"], DEFAULT_PROTECTED_NAMES)).toEqual([]);
    expect(findProtectedNames(["Frankenstein", "Pride and Prejudice"], DEFAULT_PROTECTED_NAMES)).toEqual([]);
  });

  it("tidies the admin's list, and old settings get the defaults", () => {
    expect(normalizeProtectedNames(["  Hogwarts ", "hogwarts", "", 4, "New  Series"])).toEqual(["Hogwarts", "New Series"]);
    expect(normalizeSiteSettings({}).protectedNames).toEqual(DEFAULT_PROTECTED_NAMES);
    expect(normalizeSiteSettings({ protectedNames: [] }).protectedNames).toEqual([]);
  });
});
