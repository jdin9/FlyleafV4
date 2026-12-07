"use client";

import { useState } from "react";
import { formatLength, fromMm, isValidIsbn13, toMm, type BookIssue, type Orientation, type Product, type Unit } from "@/lib/layout";
import type { DesignerBook } from "./types";
import { Agreement, Notice, Section, Segmented, inputClass, smallButtonClass } from "./ui";

type Props = {
  books: DesignerBook[];
  issues: BookIssue[];
  unit: Unit;
  inchesAccepted: boolean;
  product: Product;
  orientation: Orientation;
  /** Show a spine text box in each book (spine text mode "My own text"). */
  customText: boolean;
  /** Why the last spine text change was blocked, and for which book. */
  customTextMessage: { id: number; text: string } | null;
  onUnitChange: (unit: Unit) => void;
  onInchesAcceptedChange: (accepted: boolean) => void;
  onBookChange: (id: number, change: Partial<DesignerBook>) => void;
  onCustomTextChange: (id: number, text: string) => void;
  onAddBook: () => void;
  onRemoveBook: (id: number) => void;
  onMoveBook: (id: number, direction: -1 | 1) => void;
};

export function BooksPanel(props: Props) {
  const { books, issues, unit, inchesAccepted, product } = props;
  const inputsLocked = unit === "in" && !inchesAccepted;
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const allCollapsed = books.every((book) => collapsed.has(book.id));
  const stacked = props.orientation === "stacked";

  const toggle = (id: number) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <Section
      title="2. Your books"
      description={
        stacked
          ? "Measure each book and enter them from the bottom of the pile to the top."
          : "Measure each book and enter them in the order they sit on the shelf, left to right."
      }
    >
      <div className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-[0.2em] text-ash">Units</span>
        <Segmented
          label="Units"
          value={unit}
          onChange={props.onUnitChange}
          options={[
            { value: "mm", label: "mm", hint: "recommended" },
            { value: "in", label: "inches", hint: "less precise" },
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

      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-[0.2em] text-ash">
          {books.length} {books.length === 1 ? "book" : "books"}
        </span>
        <button
          type="button"
          className={smallButtonClass}
          onClick={() => setCollapsed(allCollapsed ? new Set() : new Set(books.map((book) => book.id)))}
        >
          {allCollapsed ? "Expand all" : "Collapse all"}
        </button>
      </div>

      <div className="flex flex-col gap-2">
        {books.map((book, index) => {
          const bookIssues = issues.filter((issue) => issue.bookIndex === index);
          const errorFor = (field: BookIssue["field"]) => bookIssues.find((issue) => issue.field === field)?.message;
          const isbnInvalid = book.isbn.trim() !== "" && !isValidIsbn13(book.isbn);
          const isCollapsed = collapsed.has(book.id);
          const hasProblem = bookIssues.length > 0 || isbnInvalid;
          const sizes = [book.heightMm, book.spineMm, ...(product === "fullCover" ? [book.coverMm] : [])];
          const summary = sizes.every(Number.isFinite)
            ? `${sizes.map((mm) => formatLength(mm, unit).split(" ")[0]).join(" × ")} ${unit}`
            : "measurements missing";
          const message = props.customTextMessage?.id === book.id ? props.customTextMessage.text : null;

          return (
            <div key={book.id} className="border border-line bg-night/30">
              <div className="flex items-center gap-2 px-3 py-2">
                <button
                  type="button"
                  onClick={() => toggle(book.id)}
                  aria-expanded={!isCollapsed}
                  aria-label={`${isCollapsed ? "Show" : "Hide"} book ${index + 1} measurements`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center border border-line text-lg leading-none text-ash hover:border-bone/50 hover:text-bone"
                >
                  {isCollapsed ? "+" : "−"}
                </button>
                <button type="button" onClick={() => toggle(book.id)} className="min-w-0 flex-1 text-left">
                  <span className="font-medium">Book {index + 1}</span>
                  {isCollapsed ? (
                    <span className={`ml-2 text-sm ${hasProblem ? "text-red-300" : "text-ash"}`}>
                      {hasProblem ? "needs attention · " : ""}
                      {summary}
                      {props.customText && book.customText ? ` · “${book.customText}”` : ""}
                    </span>
                  ) : null}
                </button>
                <div className="flex shrink-0 gap-1">
                  <button type="button" className={smallButtonClass} disabled={index === 0} onClick={() => props.onMoveBook(book.id, -1)} aria-label={`Move book ${index + 1} earlier`}>
                    ↑
                  </button>
                  <button type="button" className={smallButtonClass} disabled={index === books.length - 1} onClick={() => props.onMoveBook(book.id, 1)} aria-label={`Move book ${index + 1} later`}>
                    ↓
                  </button>
                  <button type="button" className={smallButtonClass} disabled={books.length === 1} onClick={() => props.onRemoveBook(book.id)}>
                    Remove
                  </button>
                </div>
              </div>

              {!isCollapsed ? (
                <div className="grid grid-cols-2 gap-3 border-t border-line px-3 pb-3 pt-3">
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
                  {props.customText ? (
                    <label className="col-span-2 flex flex-col gap-1 text-sm">
                      <span className="text-xs text-ash">Spine text</span>
                      <input
                        className={inputClass}
                        value={book.customText}
                        placeholder={`e.g. Volume ${index + 1}`}
                        onChange={(event) => props.onCustomTextChange(book.id, event.target.value)}
                      />
                      {message ? <span className="text-xs text-red-300">{message}</span> : null}
                    </label>
                  ) : null}
                </div>
              ) : message ? (
                <p className="border-t border-line px-3 py-2 text-xs text-red-300">{message}</p>
              ) : null}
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
