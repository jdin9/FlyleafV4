"use client";

import { useState } from "react";
import { fromMm, isValidIsbn13, toMm, type BookIssue, type Product, type Unit } from "@/lib/layout";
import type { DesignerBook } from "./types";
import { Agreement, Notice, Section, Segmented, inputClass, smallButtonClass } from "./ui";

type Props = {
  books: DesignerBook[];
  issues: BookIssue[];
  unit: Unit;
  inchesAccepted: boolean;
  product: Product;
  onUnitChange: (unit: Unit) => void;
  onInchesAcceptedChange: (accepted: boolean) => void;
  onBookChange: (id: number, change: Partial<DesignerBook>) => void;
  onAddBook: () => void;
  onRemoveBook: (id: number) => void;
  onMoveBook: (id: number, direction: -1 | 1) => void;
};

export function BooksPanel(props: Props) {
  const { books, issues, unit, inchesAccepted, product } = props;
  const inputsLocked = unit === "in" && !inchesAccepted;

  return (
    <Section title="1. Your books" description="Measure each book and enter it in the order it sits on the shelf.">
      <div className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-[0.2em] text-ash">Units</span>
        <Segmented
          label="Units"
          value={unit}
          onChange={props.onUnitChange}
          options={[
            { value: "mm", label: "mm", hint: "recommended" },
            { value: "cm", label: "cm" },
            { value: "in", label: "inches" },
          ]}
        />
      </div>

      {unit === "in" ? (
        <Notice tone="warning">
          <Agreement checked={inchesAccepted} onChange={props.onInchesAcceptedChange}>
            I understand inches are not a precise unit for book covers. Small rounding errors can make my covers fit
            badly, and I accept that risk.
          </Agreement>
          {!inchesAccepted ? <p className="mt-2 text-xs text-ash">Tick the box to enter sizes in inches, or switch to mm.</p> : null}
        </Notice>
      ) : null}

      <div className="flex flex-col gap-3">
        {books.map((book, index) => {
          const bookIssues = issues.filter((issue) => issue.bookIndex === index);
          const errorFor = (field: BookIssue["field"]) => bookIssues.find((issue) => issue.field === field)?.message;
          const isbnInvalid = book.isbn.trim() !== "" && !isValidIsbn13(book.isbn);
          return (
            <div key={book.id} className="border border-line bg-night/30 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-medium">Book {index + 1}</h3>
                <div className="flex gap-1">
                  <button type="button" className={smallButtonClass} disabled={index === 0} onClick={() => props.onMoveBook(book.id, -1)} aria-label={`Move book ${index + 1} left`}>
                    ←
                  </button>
                  <button type="button" className={smallButtonClass} disabled={index === books.length - 1} onClick={() => props.onMoveBook(book.id, 1)} aria-label={`Move book ${index + 1} right`}>
                    →
                  </button>
                  <button type="button" className={smallButtonClass} disabled={books.length === 1} onClick={() => props.onRemoveBook(book.id)}>
                    Remove
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <LengthInput label="Height" unit={unit} valueMm={book.heightMm} disabled={inputsLocked} error={errorFor("heightMm")} onChange={(heightMm) => props.onBookChange(book.id, { heightMm })} />
                <LengthInput label="Spine width" unit={unit} valueMm={book.spineMm} disabled={inputsLocked} error={errorFor("spineMm")} onChange={(spineMm) => props.onBookChange(book.id, { spineMm })} />
                {product === "fullCover" ? (
                  <LengthInput label="Cover width" unit={unit} valueMm={book.coverMm} disabled={inputsLocked} error={errorFor("coverMm")} onChange={(coverMm) => props.onBookChange(book.id, { coverMm })} />
                ) : null}
                <label className="flex flex-col gap-1 text-sm">
                  <span className="text-xs text-ash">ISBN (optional)</span>
                  <input
                    className={inputClass}
                    inputMode="numeric"
                    value={book.isbn}
                    placeholder="978…"
                    onChange={(event) => props.onBookChange(book.id, { isbn: event.target.value })}
                  />
                  {isbnInvalid ? <span className="text-xs text-red-300">That doesn&rsquo;t look like a 13-digit ISBN.</span> : null}
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <button type="button" onClick={props.onAddBook} className="border border-dashed border-bone/30 px-4 py-2 text-sm hover:border-brass hover:text-brass">
        + Add another book
      </button>
    </Section>
  );
}

/** A number box that shows and accepts the customer's unit but reports millimetres. */
function LengthInput({
  label,
  unit,
  valueMm,
  error,
  disabled,
  onChange,
}: {
  label: string;
  unit: Unit;
  valueMm: number;
  error?: string;
  disabled?: boolean;
  onChange: (valueMm: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = Number.isFinite(valueMm) ? String(Number(fromMm(valueMm, unit).toFixed(unit === "in" ? 3 : 2))) : "";

  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-xs text-ash">
        {label} ({unit})
      </span>
      <input
        className={`${inputClass} ${error ? "border-red-400/70" : ""}`}
        inputMode="decimal"
        disabled={disabled}
        value={draft ?? shown}
        onChange={(event) => {
          const text = event.target.value;
          setDraft(text);
          const parsed = Number.parseFloat(text);
          onChange(Number.isFinite(parsed) ? toMm(parsed, unit) : Number.NaN);
        }}
        onBlur={() => setDraft(null)}
      />
      {error ? <span className="text-xs text-red-300">{error}</span> : null}
    </label>
  );
}
