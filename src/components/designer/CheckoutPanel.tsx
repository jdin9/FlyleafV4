"use client";

import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  AGREEMENT_WORDING,
  countryName,
  formatCad,
  quotePrinted,
  shippingCountries,
  type AgreementKind,
  type Arrangement,
  type Book,
  type PrintDesign,
  type SavedDesign,
  type SiteSettings,
} from "@/lib/layout";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Spinner } from "./Preview";

type Props = {
  site: SiteSettings;
  books: Book[];
  arrangement: Arrangement;
  /** Everything else on the "Ready to order?" list is done. */
  ready: boolean;
  /** Agreements already ticked in the designer (low resolution, inches). */
  designerAgreements: AgreementKind[];
  design: (artworkPath: string) => PrintDesign;
  saved: SavedDesign;
  savedDesignId: string | null;
  storeArtwork: (supabase: SupabaseClient, userId: string) => Promise<string>;
  /** Called just before going to Stripe, so the unsaved-changes warning doesn't get in the way. */
  onLeaving: () => void;
};

const CHECKOUT_TICKS: AgreementKind[] = ["measurements", "proof", "copyright", "terms"];

/** The price, where to ship, the agreements, and the button to pay (SPEC §2.1, §7). */
export function CheckoutPanel(props: Props) {
  const countries = shippingCountries(props.site);
  const [country, setCountry] = useState(countries.includes("CA") ? "CA" : (countries[0] ?? ""));
  const [ticked, setTicked] = useState<Set<AgreementKind>>(new Set());
  const [busy, setBusy] = useState<null | "uploading" | "starting">(null);
  const [message, setMessage] = useState<{ text: string; signIn?: boolean } | null>(null);

  const quote = country ? quotePrinted(props.books, props.arrangement, props.site, country) : null;
  const allTicked = CHECKOUT_TICKS.every((kind) => ticked.has(kind));
  const canPay = props.ready && quote?.ok === true && allTicked && busy === null;

  const toggle = (kind: AgreementKind, on: boolean) =>
    setTicked((current) => {
      const next = new Set(current);
      if (on) next.add(kind);
      else next.delete(kind);
      return next;
    });

  async function pay() {
    setMessage(null);
    if (!isSupabaseConfigured) return setMessage({ text: "Checkout isn't switched on yet." });
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) return setMessage({ text: "Sign in to order.", signIn: true });

    try {
      setBusy("uploading");
      const path = await props.storeArtwork(supabase, data.user.id);
      setBusy("starting");
      const saved: SavedDesign = { ...props.saved, artwork: props.saved.artwork ? { ...props.saved.artwork, path } : null };
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          design: props.design(path),
          saved,
          savedDesignId: props.savedDesignId,
          country,
          agreed: [...ticked, ...props.designerAgreements],
        }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.url) {
        setBusy(null);
        return setMessage({ text: body?.problem ?? "Something went wrong. Please try again.", signIn: body?.signIn });
      }
      props.onLeaving();
      window.location.href = body.url;
    } catch (cause) {
      setBusy(null);
      setMessage({ text: cause instanceof Error ? cause.message : "Something went wrong. Please try again." });
    }
  }

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
      <label className="flex flex-col gap-1 text-sm">
        <span className="text-ash">Ship to</span>
        <select
          value={country}
          onChange={(event) => setCountry(event.target.value)}
          className="border border-line bg-night px-2 py-1.5 text-bone"
          disabled={countries.length === 0}
        >
          {countries.length === 0 ? <option value="">We aren&rsquo;t shipping anywhere right now</option> : null}
          {countries.map((code) => (
            <option key={code} value={code}>
              {countryName(code)}
            </option>
          ))}
        </select>
      </label>

      {quote?.ok ? (
        <dl className="flex flex-col gap-1 text-sm">
          {quote.price.lines.map((line) => (
            <div key={line.label} className="flex justify-between gap-4 text-ash">
              <dt>{line.label === "Shipping" ? `Shipping to ${countryName(country)}` : line.label}</dt>
              <dd>{formatCad(line.cents)}</dd>
            </div>
          ))}
          <div className="mt-1 flex justify-between gap-4 border-t border-line pt-1 font-medium">
            <dt>Total (CAD)</dt>
            <dd>{formatCad(quote.price.totalCents)}</dd>
          </div>
        </dl>
      ) : quote ? (
        <p className="text-sm text-red-300">{quote.problem}</p>
      ) : null}

      <div className="flex flex-col gap-2">
        {CHECKOUT_TICKS.map((kind) => (
          <label key={kind} className="flex cursor-pointer items-start gap-2 text-xs">
            <input
              type="checkbox"
              checked={ticked.has(kind)}
              onChange={(event) => toggle(kind, event.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brass)]"
            />
            <span>
              {kind === "terms" ? (
                <>
                  I agree to the{" "}
                  <a href="/terms" target="_blank" rel="noreferrer" className="underline hover:text-brass">
                    Terms of service
                  </a>{" "}
                  and the{" "}
                  <a href="/privacy" target="_blank" rel="noreferrer" className="underline hover:text-brass">
                    Privacy policy
                  </a>
                  .
                </>
              ) : (
                AGREEMENT_WORDING[kind]
              )}
              {kind === "proof" ? <span className="text-ash"> (the print sheets further down this page)</span> : null}
            </span>
          </label>
        ))}
      </div>

      <button
        type="button"
        onClick={pay}
        disabled={!canPay}
        className="flex w-full items-center justify-center gap-2 bg-brass px-4 py-3 text-night hover:bg-brass/85 disabled:opacity-50"
      >
        {busy ? <Spinner className="h-4 w-4" /> : null}
        {busy === "uploading"
          ? "Uploading your picture…"
          : busy === "starting"
            ? "Opening the secure payment page…"
            : !props.ready
              ? "Finish the steps above to order"
              : !allTicked
                ? "Tick the boxes to order"
                : quote?.ok
                  ? `Go to payment · ${formatCad(quote.price.totalCents)}`
                  : "Go to payment"}
      </button>
      <p className="text-xs text-ash">
        Payment is handled securely by Stripe. We check every order before printing; if we can&rsquo;t print it, you&rsquo;re refunded.
      </p>
      {message ? (
        <p className="text-xs text-red-300">
          {message.text}{" "}
          {message.signIn ? (
            <>
              <a href="/sign-in" target="_blank" rel="noreferrer" className="underline hover:text-bone">
                Sign in in a new tab
              </a>{" "}
              (your design stays here), then try again.
            </>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}
