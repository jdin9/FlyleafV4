"use client";

import { useRef, useState } from "react";
import type { PrintDesign } from "@/lib/layout";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Artwork } from "./types";
import { Spinner } from "./Preview";

type Props = {
  artwork: Artwork;
  /** Why a proof can't be made yet, or null when it can. */
  blocked: string | null;
  /** The design as the print file needs it, given where the artwork is stored. */
  design: (artworkPath: string) => PrintDesign;
};

/**
 * Makes a proof PDF of the print sheets: uploads the original picture to the customer's private
 * storage (once per picture), then asks the server to draw the sheets at true size.
 */
export function ProofDownload({ artwork, blocked, design }: Props) {
  const [status, setStatus] = useState<"idle" | "uploading" | "making">("idle");
  const [message, setMessage] = useState<{ text: string; signIn?: boolean } | null>(null);
  // The stored copy of each picture this visit, so it's only uploaded once.
  const uploaded = useRef(new Map<string, string>());

  if (!isSupabaseConfigured) return null;

  async function download() {
    setMessage(null);
    const supabase = createClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setMessage({ text: "Sign in to download a proof.", signIn: true });
      return;
    }

    let path = uploaded.current.get(artwork.url);
    try {
      if (!path) {
        setStatus("uploading");
        const original = await (await fetch(artwork.url)).blob();
        const extension = original.type === "image/png" ? "png" : "jpg";
        const newPath = `${data.user.id}/${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from("artwork").upload(newPath, original, { contentType: original.type });
        if (error) throw new Error("We couldn't upload your picture. Please check your connection and try again.");
        uploaded.current.set(artwork.url, newPath);
        path = newPath;
      }

      setStatus("making");
      const response = await fetch("/api/print", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "proof", design: design(path) }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.problem ?? "Something went wrong making the PDF. Please try again.");
      }
      const file = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = file;
      link.download = "flyleaf-proof.pdf";
      link.click();
      setTimeout(() => URL.revokeObjectURL(file), 10_000);
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Something went wrong. Please try again." });
    } finally {
      setStatus("idle");
    }
  }

  const busy = status !== "idle";
  return (
    <div className="mt-3 flex flex-col gap-2">
      <button
        type="button"
        onClick={download}
        disabled={busy || blocked !== null}
        className="flex w-full items-center justify-center gap-2 border border-brass px-4 py-2.5 text-sm text-brass hover:bg-brass/10 disabled:opacity-50"
      >
        {busy ? <Spinner className="h-4 w-4" /> : null}
        {status === "uploading" ? "Uploading your picture…" : status === "making" ? "Making your PDF…" : "Download a proof (PDF)"}
      </button>
      <p className="text-xs text-ash">
        {blocked ?? "Every sheet at true size, marked SAMPLE. Print it at 100% (not “fit to page”) to check the fit on your books."}
      </p>
      {message ? (
        <p className="text-xs text-red-300">
          {message.text}{" "}
          {message.signIn ? (
            <a href="/sign-in" target="_blank" rel="noreferrer" className="underline hover:text-bone">
              Sign in in a new tab
            </a>
          ) : null}
          {message.signIn ? " (your design stays here), then try again." : null}
        </p>
      ) : null}
    </div>
  );
}
