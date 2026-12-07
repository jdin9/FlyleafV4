"use client";

import { LARGE_TITLE_MAX_CHARS, type Orientation, type SpineTextDirection, type SpineTextMode } from "@/lib/layout";
import { COVER_FONTS } from "./fonts";
import { mmToPoints } from "./measure";
import type { TitleSettings } from "./types";
import { Notice, inputClass } from "./ui";

export const TITLE_SIZE_RANGE_MM = { min: 4, max: 60 };
export const SPINE_SIZE_RANGE_MM = { min: 2.5, max: 20 };

type Props = {
  fontKey: string;
  textColor: string;
  title: TitleSettings;
  spineMode: SpineTextMode;
  spineSizeMm: number;
  spineDirection: SpineTextDirection;
  orientation: Orientation;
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
  onSpineDirectionChange: (direction: SpineTextDirection) => void;
};

const labelClass = "text-xs uppercase tracking-[0.2em] text-ash";

/** The text controls, in a bar across the top of the designer. All text shares one font and colour. */
export function TextBar(props: Props) {
  const { title } = props;
  const stacked = props.orientation === "stacked";
  const positionLabel = (pct: number) => {
    if (pct <= 5) return stacked ? "right" : "bottom";
    if (pct >= 95) return stacked ? "left" : "top";
    return `${pct}%`;
  };

  return (
    <section aria-label="Text" className="flex flex-col gap-4 border border-line bg-coal/60 p-4">
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <span className={`${labelClass} shrink-0`}>Font</span>
        <div className="flex min-w-0 flex-1 flex-wrap gap-1">
          {COVER_FONTS.map((font) => (
            <button
              key={font.key}
              type="button"
              onClick={() => props.onFontChange(font.key)}
              aria-pressed={props.fontKey === font.key}
              className={`shrink-0 whitespace-nowrap border px-3 py-1.5 text-base ${
                props.fontKey === font.key ? "border-brass bg-brass/10" : "border-line hover:border-bone/40"
              }`}
              style={{ fontFamily: font.family, fontWeight: font.weight }}
            >
              {font.label}
            </button>
          ))}
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm">
          <span className={labelClass}>Colour</span>
          <input
            type="color"
            value={props.textColor}
            onChange={(event) => props.onTextColorChange(event.target.value)}
            className="h-9 w-12 cursor-pointer border border-line bg-transparent"
            aria-label="Text colour"
          />
        </label>
      </div>

      <div className="grid gap-4 border-t border-line pt-4 lg:grid-cols-2 lg:gap-6">
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <span className={labelClass}>Title across the spines</span>
            <span className="text-xs text-ash">
              {title.text.length} / {LARGE_TITLE_MAX_CHARS}
            </span>
          </div>
          <textarea
            className={inputClass}
            rows={1}
            value={title.text}
            placeholder="e.g. The Complete Collection"
            onChange={(event) => props.onTitleTextChange(event.target.value)}
          />
          <div className="grid grid-cols-2 gap-4">
            <Slider
              label="Size"
              value={title.sizeMm}
              {...TITLE_SIZE_RANGE_MM}
              step={0.5}
              display={`${Math.round(mmToPoints(title.sizeMm))} pt`}
              onChange={props.onTitleSizeChange}
            />
            <Slider
              label="Position"
              value={title.positionPct}
              min={0}
              max={100}
              step={1}
              display={positionLabel(title.positionPct)}
              onChange={props.onTitlePositionChange}
            />
          </div>
          {props.titleMessage ? <Notice tone="error">{props.titleMessage}</Notice> : null}
        </div>

        <div className="flex flex-col gap-2">
          <span className={labelClass}>Small text on each spine</span>
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              className={inputClass}
              aria-label="Spine text"
              value={props.spineMode}
              onChange={(event) => props.onSpineModeChange(event.target.value as SpineTextMode)}
            >
              <option value="none">None</option>
              <option value="custom">My own text for each book</option>
              <option value="number">Numbers (1, 2, 3…)</option>
              <option value="roman">Roman numerals (I, II, III…)</option>
            </select>
            <select
              className={inputClass}
              aria-label="Spine text direction"
              value={props.spineDirection}
              disabled={props.spineMode === "none"}
              onChange={(event) => props.onSpineDirectionChange(event.target.value as SpineTextDirection)}
            >
              <option value="down">Reads top to bottom</option>
              <option value="up">Reads bottom to top</option>
              <option value="across">Across the spine</option>
            </select>
          </div>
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
          {props.spineMode === "custom" ? (
            <p className="text-xs text-ash">Type each book&rsquo;s text in its card under &ldquo;Your books&rdquo;.</p>
          ) : null}
          {props.spineMessage ? <Notice tone="error">{props.spineMessage}</Notice> : null}
        </div>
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
    </section>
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
