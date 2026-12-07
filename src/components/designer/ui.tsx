import type { ReactNode } from "react";

/** A titled block of controls in the designer's side panel. */
export function Section({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="border border-line bg-coal/60 p-4">
      <h2 className="font-display text-lg">{title}</h2>
      {description ? <p className="mt-1 text-xs text-ash">{description}</p> : null}
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

/** A row of mutually exclusive buttons, like a radio group. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap border border-line">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={`flex-1 px-2 py-1.5 text-xs transition ${
              selected ? "bg-brass text-night" : "text-bone hover:bg-bone/5"
            }`}
          >
            {option.label}
            {option.hint ? <span className="block text-[10px] opacity-75">{option.hint}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

type Tone = "info" | "warning" | "error" | "success";

const TONES: Record<Tone, string> = {
  info: "border-line bg-night/40 text-ash",
  warning: "border-brass/50 bg-brass/10 text-bone",
  error: "border-red-400/50 bg-red-500/10 text-red-200",
  success: "border-fold/40 bg-fold/10 text-bone",
};

export function Notice({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return <div className={`border px-3 py-2 text-xs ${TONES[tone]}`}>{children}</div>;
}

/** A labelled checkbox used for the customer agreements (inches, low resolution). */
export function Agreement({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-2 text-xs">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brass)]"
      />
      <span>{children}</span>
    </label>
  );
}

export const inputClass =
  "w-full border border-line bg-night/60 px-2.5 py-1.5 text-sm text-bone outline-none focus:border-brass disabled:opacity-50";

export const smallButtonClass =
  "border border-line px-2 py-1 text-xs text-ash transition hover:border-bone/50 hover:text-bone disabled:opacity-30";
