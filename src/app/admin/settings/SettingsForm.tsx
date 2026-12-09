"use client";

import { useState, useTransition } from "react";
import {
  COUNTRY_CODES,
  LAYOUT_LIMITS,
  countryName,
  PRICE_LABELS,
  paperIdFor,
  validateSiteSettings,
  type LayoutSettings,
  type PaperSize,
  type PriceSettings,
  type ShippingSettings,
  type SiteSettings,
} from "@/lib/layout";
import { saveSiteSettings } from "./actions";

const MM_PER_INCH = 25.4;
/** Every country, sorted by its English name, for the shipping drop-downs. */
const COUNTRIES = COUNTRY_CODES.map((code) => ({ code, name: countryName(code) })).sort((a, b) => a.name.localeCompare(b.name));

const inputClass =
  "w-full border border-line bg-night/60 px-2.5 py-1.5 text-sm text-bone outline-none focus:border-brass";

/** The admin settings form. Paper sizes are entered in inches (how print shops sell them) and stored in mm. */
export function SettingsForm({ initial }: { initial: SiteSettings }) {
  const [settings, setSettings] = useState(initial);
  const [saved, setSaved] = useState<SiteSettings>(initial);
  const [serverProblems, setServerProblems] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const problems = validateSiteSettings(settings);
  const changed = JSON.stringify(settings) !== JSON.stringify(saved);

  const setLayout = (key: keyof LayoutSettings, value: number) =>
    setSettings((current) => ({ ...current, layout: { ...current.layout, [key]: value } }));
  const setPrice = (key: keyof PriceSettings, cents: number) =>
    setSettings((current) => ({ ...current, pricing: { ...current.pricing, [key]: cents } }));
  const setShipping = (change: Partial<ShippingSettings>) =>
    setSettings((current) => ({ ...current, shipping: { ...current.shipping, ...change } }));
  const setRate = (index: number, change: Partial<ShippingSettings["rates"][number]>) =>
    setShipping({ rates: settings.shipping.rates.map((rate, i) => (i === index ? { ...rate, ...change } : rate)) });
  const setPaper = (index: number, change: Partial<PaperSize>) =>
    setSettings((current) => ({
      ...current,
      papers: current.papers.map((paper, i) => (i === index ? { ...paper, ...change } : paper)),
    }));

  function save() {
    setMessage(null);
    startTransition(async () => {
      const result = await saveSiteSettings(settings);
      if (result.ok) {
        setSaved(settings);
        setServerProblems([]);
        setMessage("Saved. The designer is using these settings now.");
      } else {
        setServerProblems(result.problems);
      }
    });
  }

  return (
    <div className="mt-8 flex flex-col gap-6">
      <Card title="Paper sizes" note="The designer picks the smallest switched-on size that fits each book's cover. Switch sizes off to test with only the paper you have.">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-ash">
              <tr>
                <th className="pb-2 font-normal">On</th>
                <th className="pb-2 font-normal">Name</th>
                <th className="pb-2 font-normal">Short side (in)</th>
                <th className="pb-2 font-normal">Long side (in)</th>
                <th className="pb-2 font-normal">Print price</th>
                <th className="pb-2 font-normal">PDF price</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {settings.papers.map((paper, index) => (
                <tr key={paper.id} className="border-t border-line">
                  <td className="py-2 pr-2">
                    <input
                      type="checkbox"
                      checked={paper.active}
                      onChange={(event) => setPaper(index, { active: event.target.checked })}
                      className="h-4 w-4 accent-[var(--brass)]"
                      aria-label={`Use ${paper.name}`}
                    />
                  </td>
                  <td className="py-2 pr-2">
                    <input className={inputClass} value={paper.name} onChange={(event) => setPaper(index, { name: event.target.value })} />
                  </td>
                  <td className="py-2 pr-2">
                    <NumberInput value={paper.widthMm / MM_PER_INCH} decimals={2} onChange={(inches) => setPaper(index, { widthMm: inches * MM_PER_INCH })} />
                  </td>
                  <td className="py-2 pr-2">
                    <NumberInput value={paper.heightMm / MM_PER_INCH} decimals={2} onChange={(inches) => setPaper(index, { heightMm: inches * MM_PER_INCH })} />
                  </td>
                  <td className="py-2 pr-2">
                    <MoneyInput cents={paper.printPriceCents} onChange={(cents) => setPaper(index, { printPriceCents: cents })} />
                  </td>
                  <td className="py-2 pr-2">
                    <MoneyInput cents={paper.digitalPriceCents} onChange={(cents) => setPaper(index, { digitalPriceCents: cents })} />
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      className="border border-line px-2 py-1 text-xs text-ash hover:border-bone/50 hover:text-bone disabled:opacity-30"
                      disabled={settings.papers.length === 1}
                      onClick={() => setSettings((current) => ({ ...current, papers: current.papers.filter((_, i) => i !== index) }))}
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          className="self-start border border-dashed border-bone/30 px-3 py-1.5 text-sm hover:border-brass hover:text-brass"
          onClick={() =>
            setSettings((current) => ({
              ...current,
              papers: [
                ...current.papers,
                {
                  id: paperIdFor("New size", current.papers.map((paper) => paper.id)),
                  name: "New size",
                  widthMm: 8.5 * MM_PER_INCH,
                  heightMm: 11 * MM_PER_INCH,
                  printPriceCents: 0,
                  digitalPriceCents: 0,
                  active: false,
                },
              ],
            }))
          }
        >
          + Add a paper size
        </button>
      </Card>

      <Card title="Prices (CAD)" note="Printed order = base fee + packaging + each sheet's print price + shipping to their country. PDF order = base fee + each sheet's PDF price.">
        <div className="grid gap-4 sm:grid-cols-3">
          {(Object.keys(PRICE_LABELS) as (keyof PriceSettings)[]).map((key) => (
            <label key={key} className="flex flex-col gap-1 text-xs text-ash">
              {PRICE_LABELS[key]}
              <MoneyInput cents={settings.pricing[key]} onChange={(cents) => setPrice(key, cents)} />
            </label>
          ))}
        </div>
      </Card>

      <Card title="Shipping (CAD)" note="One fee per printed order, by the country it ships to. Countries not listed use the “everywhere else” fee, or can't order prints if it's off.">
        <div className="flex flex-col gap-2">
          {settings.shipping.rates.map((rate, index) => {
            const taken = new Set(settings.shipping.rates.filter((_, i) => i !== index).map((other) => other.country));
            return (
              <div key={index} className="flex flex-wrap items-center gap-2">
                <select
                  className={`${inputClass} w-auto min-w-56 flex-1`}
                  value={rate.country}
                  aria-label="Country"
                  onChange={(event) => setRate(index, { country: event.target.value })}
                >
                  {COUNTRIES.filter((country) => !taken.has(country.code)).map((country) => (
                    <option key={country.code} value={country.code}>
                      {country.name}
                    </option>
                  ))}
                </select>
                <div className="w-36">
                  <MoneyInput cents={rate.cents} onChange={(cents) => setRate(index, { cents })} />
                </div>
                <button
                  type="button"
                  className="border border-line px-2 py-1 text-xs text-ash hover:border-bone/50 hover:text-bone"
                  onClick={() => setShipping({ rates: settings.shipping.rates.filter((_, i) => i !== index) })}
                >
                  Remove
                </button>
              </div>
            );
          })}
        </div>
        <button
          type="button"
          className="self-start border border-dashed border-bone/30 px-3 py-1.5 text-sm hover:border-brass hover:text-brass"
          onClick={() => {
            const used = new Set(settings.shipping.rates.map((rate) => rate.country));
            const next = ["CA", "US", "GB", "AU"].find((code) => !used.has(code)) ?? COUNTRIES.find((country) => !used.has(country.code))?.code;
            if (next) setShipping({ rates: [...settings.shipping.rates, { country: next, cents: settings.shipping.everywhereElseCents ?? 0 }] });
          }}
        >
          + Add a country
        </button>
        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={settings.shipping.everywhereElseCents !== null}
              onChange={(event) => setShipping({ everywhereElseCents: event.target.checked ? 0 : null })}
              className="h-4 w-4 accent-[var(--brass)]"
            />
            Ship everywhere else
          </label>
          {settings.shipping.everywhereElseCents !== null ? (
            <div className="w-36">
              <MoneyInput cents={settings.shipping.everywhereElseCents} onChange={(cents) => setShipping({ everywhereElseCents: cents })} />
            </div>
          ) : (
            <span className="text-xs text-ash">Only the countries above can order prints.</span>
          )}
        </div>
      </Card>

      <Card title="Layout rules" note="Changing these changes every design. The defaults come from the spec.">
        <div className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(LAYOUT_LIMITS) as (keyof LayoutSettings)[]).map((key) => (
            <label key={key} className="flex flex-col gap-1 text-xs text-ash">
              {LAYOUT_LIMITS[key].label}
              <NumberInput value={settings.layout[key]} decimals={2} onChange={(value) => setLayout(key, value)} />
            </label>
          ))}
        </div>
      </Card>

      <Card
        title="Protected names"
        note="One per line. When a customer's title or spine text mentions one of these, the designer tells them we can't print copyrighted or trademarked titles. It's a reminder only: you still review every order."
      >
        <textarea
          value={settings.protectedNames.join("\n")}
          onChange={(event) => setSettings((current) => ({ ...current, protectedNames: event.target.value.split("\n") }))}
          rows={10}
          aria-label="Protected names, one per line"
          className="border border-line bg-night px-3 py-2 text-sm"
        />
      </Card>

      <div className="sticky bottom-0 flex flex-col gap-3 border border-line bg-night/95 p-4 backdrop-blur">
        {[...problems, ...serverProblems].length > 0 ? (
          <ul className="list-disc pl-5 text-sm text-red-300">
            {[...new Set([...problems, ...serverProblems])].map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={save}
            disabled={pending || problems.length > 0 || !changed}
            className="bg-brass px-5 py-2 text-sm text-night hover:bg-brass/85 disabled:opacity-50"
          >
            {pending ? "Saving…" : "Save settings"}
          </button>
          <button
            type="button"
            onClick={() => setSettings(saved)}
            disabled={pending || !changed}
            className="border border-line px-4 py-2 text-sm text-ash hover:border-bone/50 hover:text-bone disabled:opacity-40"
          >
            Undo changes
          </button>
          <span className="text-sm text-ash">{message ?? (changed ? "You have unsaved changes." : "All changes saved.")}</span>
        </div>
      </div>
    </div>
  );
}

function Card({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border border-line bg-coal/60 p-5">
      <div>
        <h2 className="font-display text-xl">{title}</h2>
        {note ? <p className="mt-1 text-xs text-ash">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

/** A number box that keeps what's being typed until it's a valid number. */
function NumberInput({ value, decimals, onChange }: { value: number; decimals: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      className={inputClass}
      inputMode="decimal"
      value={draft ?? String(Number(value.toFixed(decimals)))}
      onChange={(event) => {
        setDraft(event.target.value);
        const parsed = Number.parseFloat(event.target.value);
        onChange(Number.isFinite(parsed) ? parsed : Number.NaN);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

/** Dollars on screen, whole cents underneath. */
function MoneyInput({ cents, onChange }: { cents: number; onChange: (cents: number) => void }) {
  return (
    <div className="flex items-center gap-1">
      <span className="text-ash">$</span>
      <NumberInput value={cents / 100} decimals={2} onChange={(dollars) => onChange(Math.round(dollars * 100))} />
    </div>
  );
}
