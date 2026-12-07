"use client";

import { LARGE_TITLE_MAX_CHARS, type SpineTextMode } from "@/lib/layout";
import { COVER_FONTS } from "./fonts";
import { mmToPoints } from "./measure";
import type { DesignerBook, TitleSettings } from "./types";
import { Notice, Section, inputClass } from "./ui";

export const TITLE_SIZE_RANGE_MM = { min: 4, max: 60 };
export const SPINE_SIZE_RANGE_MM = { min: 2.5, max: 20 };

type Props = {
  fontKey: string;
  textColor: string;
  title: TitleSettings;
  spineMode: SpineTextMode;
  spineSizeMm: number;
  books: DesignerBook[];
  /** Why the last change was blocked, if it was. */
  titleMessage: string | null;
  spineMessage: string | null;
  /** Text that no longer fits after the books changed. */
  fitWarnings: string[];
  onFontChange: (key: string) => void;
  onTextColorChange: (color: string) => void;
  onTitleTextChange: (text: string) => void;
  onTitleSizeChange: (sizeMm: number) => void;
  onTitlePositionChange: (pct: number) => void;
  onSpineModeChange: (mode: SpineTextMode) => void;
  onSpineSizeChange: (sizeMm: number) => void;
  onSpineCustomTextChange: (id: number, text: string) => void;
};

export function TextPanel(props: Props) {
  const { title } = props;

  return (
    <Section title="3. Text" description="Add a title across the spines and a label on each one. All text shares one font and colour.">
      <div className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-[0.2em] text-ash">Font</span>
        <div className="grid grid-cols-2 gap-1">
          {COVER_FONTS.map((font) => (
            <button
              key={font.key}
              type="button"
              onClick={() => props.onFontChange(font.key)}
              aria-pressed={props.fontKey === font.key}
              className={`border px-2 py-2 text-left text-base ${
                props.fontKey === font.key ? "border-brass bg-brass/10" : "border-line hover:border-bone/40"
              }`}
              style={{ fontFamily: font.family, fontWeight: font.weight }}
            >
              {font.label}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between gap-3 text-sm">
        Text colour
        <input
          type="color"
          value={props.textColor}
          onChange={(event) => props.onTextColorChange(event.target.value)}
          className="h-9 w-14 cursor-pointer border border-line bg-transparent"
          aria-label="Text colour"
        />
      </label>

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <span className="text-xs uppercase tracking-[0.2em] text-ash">Title across the spines</span>
        <textarea
          className={inputClass}
          rows={2}
          value={title.text}
          placeholder="e.g. The Complete Collection"
          onChange={(event) => props.onTitleTextChange(event.target.value)}
        />
        <span className="self-end text-xs text-ash">
          {title.text.length} / {LARGE_TITLE_MAX_CHARS}
        </span>
        <Slider
          label="Size"
          value={title.sizeMm}
          {...TITLE_SIZE_RANGE_MM}
          step={0.5}
          display={`${Math.round(mmToPoints(title.sizeMm))} pt`}
          onChange={props.onTitleSizeChange}
        />
        <Slider
          label="Height on the spines"
          value={title.positionPct}
          min={0}
          max={100}
          step={1}
          display={title.positionPct <= 5 ? "bottom" : title.positionPct >= 95 ? "top" : `${title.positionPct}%`}
          onChange={props.onTitlePositionChange}
        />
        {props.titleMessage ? <Notice tone="error">{props.titleMessage}</Notice> : null}
      </div>

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <span className="text-xs uppercase tracking-[0.2em] text-ash">Text on each spine</span>
        <select
          className={inputClass}
          value={props.spineMode}
          onChange={(event) => props.onSpineModeChange(event.target.value as SpineTextMode)}
        >
          <option value="none">None</option>
          <option value="custom">My own text for each book</option>
          <option value="number">Numbers (1, 2, 3…)</option>
          <option value="roman">Roman numerals (I, II, III…)</option>
        </select>
        <p className="text-xs text-ash">Book titles from the ISBN are coming in a later update.</p>

        {props.spineMode === "custom" ? (
          <div className="flex flex-col gap-2">
            {props.books.map((book, index) => (
              <label key={book.id} className="flex items-center gap-2 text-sm">
                <span className="w-16 shrink-0 text-ash">Book {index + 1}</span>
                <input
                  className={inputClass}
                  value={book.customText}
                  onChange={(event) => props.onSpineCustomTextChange(book.id, event.target.value)}
                />
              </label>
            ))}
          </div>
        ) : null}

        {props.spineMode !== "none" ? (
          <Slider
            label="Size"
            value={props.spineSizeMm}
            {...SPINE_SIZE_RANGE_MM}
            step={0.25}
            display={`${Math.round(mmToPoints(props.spineSizeMm))} pt`}
            onChange={props.onSpineSizeChange}
          />
        ) : null}
        {props.spineMessage ? <Notice tone="error">{props.spineMessage}</Notice> : null}
      </div>

      {props.fitWarnings.length > 0 ? (
        <Notice tone="warning">
          <ul className="list-disc pl-4">
            {props.fitWarnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Notice>
      ) : null}
    </Section>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="flex justify-between text-ash">
        {label}
        <span className="text-bone">{display}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="accent-[var(--brass)]"
      />
    </label>
  );
}
