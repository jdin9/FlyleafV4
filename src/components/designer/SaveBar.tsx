"use client";

import { useState, type FormEvent } from "react";
import { DESIGN_NAME_MAX, cleanDesignName } from "@/lib/layout";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { Spinner } from "./Preview";
import { inputClass } from "./ui";

export type SaveResult = { ok: true } | { ok: false; message: string; signIn?: boolean };

type Props = {
  /** The saved design being edited, or null for a new one. */
  current: { id: string; name: string } | null;
  dirty: boolean;
  /** Opening a saved design: shown instead of the buttons while it loads. */
  loading: boolean;
  loadError: string | null;
  onSave: (name: string, asNew: boolean) => Promise<SaveResult>;
};

/** The design's name, whether it has unsaved changes, and the Save buttons (SPEC §5.7). */
export function SaveBar({ current, dirty, loading, loadError, onSave }: Props) {
  const [naming, setNaming] = useState<null | { asNew: boolean }>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; signIn?: boolean; tone: "error" | "ok" } | null>(null);

  if (!isSupabaseConfigured) return null;

  async function save(saveName: string, asNew: boolean) {
    setSaving(true);
    setMessage(null);
    const result = await onSave(saveName, asNew);
    setSaving(false);
    if (result.ok) {
      setNaming(null);
      setMessage({ text: "Saved.", tone: "ok" });
    } else {
      setMessage({ text: result.message, signIn: result.signIn, tone: "error" });
    }
  }

  function startNaming(asNew: boolean) {
    setMessage(null);
    setName(asNew && current ? `${current.name} (copy)` : (current?.name ?? ""));
    setNaming({ asNew });
  }

  function submitName(event: FormEvent) {
    event.preventDefault();
    const cleaned = cleanDesignName(name);
    if (!cleaned) return setMessage({ text: "Give your design a name.", tone: "error" });
    void save(cleaned, naming?.asNew ?? true);
  }

  return (
    <section aria-label="Save" className="flex flex-col gap-2 border border-line bg-coal/60 px-3 py-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="min-w-0 flex-1">
          {loading ? (
            <span className="flex items-center gap-2 text-sm text-ash">
              <Spinner className="h-4 w-4" /> Opening your design…
            </span>
          ) : (
            <>
              <span className="font-display text-lg">{current?.name ?? "New design"}</span>
              <span className={`ml-3 text-xs ${dirty ? "text-brass" : "text-ash"}`}>
                {dirty ? "Unsaved changes" : current ? "All changes saved" : "Not saved yet"}
              </span>
            </>
          )}
        </div>
        {!loading && !naming ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving || (current !== null && !dirty)}
              onClick={() => (current ? save(current.name, false) : startNaming(true))}
              className="flex items-center gap-2 bg-brass px-4 py-1.5 text-sm text-night hover:bg-brass/85 disabled:opacity-50"
            >
              {saving ? <Spinner className="h-4 w-4" /> : null}
              {saving ? "Saving…" : "Save my design"}
            </button>
            {current ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => startNaming(true)}
                className="border border-line px-3 py-1.5 text-sm hover:border-bone/50 disabled:opacity-50"
              >
                Save as new…
              </button>
            ) : null}
            <a href="/account" className="border border-line px-3 py-1.5 text-sm text-ash hover:border-bone/50 hover:text-bone">
              My designs
            </a>
          </div>
        ) : null}
      </div>

      {naming ? (
        <form onSubmit={submitName} className="flex flex-wrap items-center gap-2">
          <input
            autoFocus
            className={`${inputClass} min-w-48 flex-1`}
            value={name}
            maxLength={DESIGN_NAME_MAX}
            placeholder="Name your design, e.g. Lord of the Rings set"
            aria-label="Design name"
            onChange={(event) => setName(event.target.value)}
          />
          <button type="submit" disabled={saving} className="flex items-center gap-2 bg-brass px-4 py-1.5 text-sm text-night disabled:opacity-50">
            {saving ? <Spinner className="h-4 w-4" /> : null}
            {saving ? "Saving…" : "Save"}
          </button>
          <button type="button" disabled={saving} onClick={() => setNaming(null)} className="px-3 py-1.5 text-sm text-ash hover:text-bone">
            Cancel
          </button>
        </form>
      ) : null}

      {loadError ? <p className="text-xs text-red-300">{loadError}</p> : null}
      {message ? (
        <p className={`text-xs ${message.tone === "ok" ? "text-fold" : "text-red-300"}`}>
          {message.text}{" "}
          {message.signIn ? (
            <>
              <a href="/sign-in" target="_blank" rel="noreferrer" className="underline hover:text-bone">
                Sign in in a new tab
              </a>{" "}
              (your design stays here), then save again.
            </>
          ) : null}
        </p>
      ) : null}
    </section>
  );
}
