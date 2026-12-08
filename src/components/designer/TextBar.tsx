"use client";

import { useEffect, useRef, useState } from "react";
import { LARGE_TITLE_MAX_CHARS, type Orientation, type SpineTextDirection, type SpineTextMode, type SpineTextAnchor, type TextAlign } from "@/lib/layout";
import { COVER_FONTS, fontByKey } from "./fonts";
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
  /** Text that was made smaller to fit. */
  shrinkNotes: string[];
  onFontChange: (key: string) => void;
  onTextColorChange: (color: string) => void;
  onTitleTextChange: (text: string) => void;
  onTitleSizeChange: (sizeMm: number) => void;
  onTitlePositionChange: (pct: number) => void;
  onSpineModeChange: (mode: SpineTextMode) => void;
  onSpineSizeChange: (sizeMm: number) => void;
  onSpineDirectionChange: (direction: SpineTextDirection) => void;
  spineAlign: TextAlign;
  spineAnchor: SpineTextAnchor;
  onSpineAnchorChange: (anchor: SpineTextAnchor) => void;
  spinePositionPct: number;
  onSpinePositionChange: (pct: number) => void;
  onSpineAlignChange: (align: TextAlign) => void;
  onTitleAlignChange: (align: TextAlign) => void;
  onTitleRowAlignChange: (align: TextAlign) => void;
};

/**
 * The text controls: a slim bar above the preview (font, colour, title, spine text), with the
 * finer settings tucked into a drop-down. All text shares one font and colour.
 */
export function TextBar(props: Props) {
  const { title } = props;
  const [open, setOpen] = useState(false);
  const stacked = props.orientation === "stacked";
  const positionLabel = (pct: number) => {
    if (pct <= 5) return stacked ? "right" : "bottom";
    if (pct >= 95) return stacked ? "left" : "top";
    return `${pct}%`;
  };
  const messages = [props.titleMessage, props.spineMessage].filter((message): message is string => Boolean(message));

  return (
    <section aria-label="Text" className="border border-line bg-coal/60">
      <div className="flex flex-wrap items-center gap-2 p-2">
        <FontPicker value={props.fontKey} onChange={props.onFontChange} />
        <input
          type="color"
          value={props.textColor}
          onChange={(event) => props.onTextColorChange(event.target.value)}
          className="h-8 w-9 shrink-0 cursor-pointer border border-line bg-transparent"
          aria-label="Text colour"
          title="Text colour"
        />
        <textarea
          rows={1}
          className={`${inputClass} min-w-40 flex-[2] resize-y`}
          value={title.text}
          placeholder="Title across the spines"
          aria-label="Title across the spines"
          onChange={(event) => props.onTitleTextChange(event.target.value)}
        />
        <select
          className={`${inputClass} w-auto min-w-36 flex-1`}
          aria-label="Small text on each spine"
          value={props.spineMode}
          onChange={(event) => props.onSpineModeChange(event.target.value as SpineTextMode)}
        >
          <option value="none">No spine text</option>
          <option value="custom">My own spine text</option>
          <option value="number">Numbers 1, 2, 3</option>
          <option value="roman">Roman I, II, III</option>
        </select>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          className="shrink-0 border border-line px-2.5 py-1.5 text-xs text-ash hover:border-bone/50 hover:text-bone"
        >
          Text settings {open ? "▴" : "▾"}
        </button>
      </div>

      {open ? (
        <div className="grid gap-x-5 gap-y-3 border-t border-line p-3 sm:grid-cols-2 lg:grid-cols-3">
          <Slider
            label="Title size"
            value={title.sizeMm}
            {...TITLE_SIZE_RANGE_MM}
            step={0.5}
            display={`${Math.round(mmToPoints(title.sizeMm))} pt`}
            onChange={props.onTitleSizeChange}
          />
          <Slider
            label="Title position"
            value={title.positionPct}
            min={0}
            max={100}
            step={1}
            display={positionLabel(title.positionPct)}
            onChange={props.onTitlePositionChange}
          />
          <AlignPicker label="Title text alignment" value={title.align} onChange={props.onTitleAlignChange} />
          <AlignPicker
            label={stacked ? "Title place on the pile" : "Title place on the books"}
            value={title.rowAlign}
            onChange={props.onTitleRowAlignChange}
            names={stacked ? { left: "Bottom", center: "Middle", right: "Top" } : undefined}
          />
          <Slider
            label="Spine text size"
            value={props.spineSizeMm}
            {...SPINE_SIZE_RANGE_MM}
            step={0.25}
            display={`${Math.round(mmToPoints(props.spineSizeMm))} pt`}
            onChange={props.onSpineSizeChange}
          />
          <label className="flex flex-col gap-1 text-xs text-ash">
            Spine text direction
            <select
              className={inputClass}
              value={props.spineDirection}
              onChange={(event) => props.onSpineDirectionChange(event.target.value as SpineTextDirection)}
            >
              <option value="down">Reads top to bottom</option>
              <option value="up">Reads bottom to top</option>
              <option value="across">Across the spine</option>
            </select>
          </label>
          <AlignPicker
            label="Spine text blocks line up by their"
            value={props.spineAnchor === "bottom" ? "left" : props.spineAnchor === "top" ? "right" : "center"}
            onChange={(value) => props.onSpineAnchorChange(value === "left" ? "bottom" : value === "right" ? "top" : "middle")}
            names={{ left: "Bottoms", center: "Middles", right: "Tops" }}
          />
          <Slider
            label={stacked ? "Spine text position (along the pile)" : "Spine text position (up the spines)"}
            value={props.spinePositionPct}
            min={0}
            max={100}
            step={1}
            display={positionLabel(props.spinePositionPct)}
            onChange={props.onSpinePositionChange}
          />
          {props.spineDirection === "across" ? (
            <AlignPicker label="Spine text alignment" value={props.spineAlign} onChange={props.onSpineAlignChange} />
          ) : null}
          <p className="text-[11px] text-ash sm:col-span-2 lg:col-span-3">
            Title: {title.text.length} / {LARGE_TITLE_MAX_CHARS} characters. Long titles wrap onto more lines on their own; press
            Enter to start a new line yourself.
            {" "}Spine text wraps onto up to 3 lines. On the printed sheets the title carries on 2 cm onto the front and back covers.
            {props.spineMode === "custom" ? " Type each book's spine text in its card under “Your books”." : ""}
          </p>
        </div>
      ) : null}

      {props.shrinkNotes.length > 0 ? (
        <p className="border-t border-line px-3 py-1.5 text-[11px] text-ash">
          {props.shrinkNotes.join(" ")} It grows back to the size you chose when there&rsquo;s room.
        </p>
      ) : null}

      {messages.length > 0 || props.fitWarnings.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-line p-2">
          {messages.map((message) => (
            <Notice key={message} tone="error">
              {message}
            </Notice>
          ))}
          {props.fitWarnings.length > 0 ? (
            <Notice tone="warning">
              <ul className="list-disc pl-4">
                {props.fitWarnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </Notice>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** A drop-down that shows each font in its own typeface. */
function FontPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = fontByKey(value);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !ref.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Font: ${current.label}`}
        className="flex w-44 items-center justify-between gap-2 border border-line bg-night/60 px-2.5 py-1 text-base hover:border-bone/40"
      >
        <span className="truncate" style={{ fontFamily: current.family, fontWeight: current.weight }}>
          {current.label}
        </span>
        <span className="text-xs text-ash">▾</span>
      </button>
      {open ? (
        <ul role="listbox" aria-label="Font" className="absolute left-0 top-full z-20 mt-1 w-56 border border-line bg-night py-1 shadow-xl shadow-black/50">
          {COVER_FONTS.map((font) => (
            <li key={font.key}>
              <button
                type="button"
                role="option"
                aria-selected={font.key === value}
                onClick={() => {
                  onChange(font.key);
                  setOpen(false);
                }}
                className={`w-full px-3 py-1.5 text-left text-lg hover:bg-bone/5 ${font.key === value ? "text-brass" : ""}`}
                style={{ fontFamily: font.family, fontWeight: font.weight }}
              >
                {font.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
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
    <label className="flex flex-col gap-1 text-xs">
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

function AlignPicker({
  label,
  value,
  onChange,
  names = { left: "Left", center: "Centre", right: "Right" },
}: {
  label: string;
  value: TextAlign;
  onChange: (align: TextAlign) => void;
  names?: Record<TextAlign, string>;
}) {
  const options = (["left", "center", "right"] as const).map((option) => ({ value: option, label: names[option] }));
  return (
    <div className="flex flex-col gap-1 text-xs text-ash">
      {label}
      <div role="radiogroup" aria-label={label} className="flex border border-line">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={value === option.value}
            onClick={() => onChange(option.value)}
            className={`flex-1 px-2 py-1.5 ${value === option.value ? "bg-brass text-night" : "text-bone hover:bg-bone/5"}`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
