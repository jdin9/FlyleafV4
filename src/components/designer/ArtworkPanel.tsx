"use client";

import { useRef, useState } from "react";
import { AGREEMENT_WORDING, type Product } from "@/lib/layout";
import { openPicture } from "./artworkStorage";
import { Spinner } from "./Preview";
import type { Artwork } from "./types";
import { Agreement, Notice, Section, smallButtonClass } from "./ui";

type Props = {
  artwork: Artwork;
  dpi: number | null;
  minDpi: number;
  lowResAccepted: boolean;
  suggestSpineWrap: boolean;
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onProductChange: (product: Product) => void;
  onArtworkChange: (artwork: Artwork) => void;
  onLowResAcceptedChange: (accepted: boolean) => void;
  onDismissSpineWrapSuggestion: () => void;
  onRecenter: () => void;
  onZoom: (factor: number) => void;
};

export function ArtworkPanel(props: Props) {
  const { artwork, dpi, minDpi } = props;
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const isLowRes = dpi !== null && dpi < minDpi;

  async function handleFile(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setUploadError("Please choose a JPG or PNG image.");
      return;
    }
    setUploadError(null);
    props.onLoadingChange(true);
    // Let the spinner paint before the browser gets busy decoding a big photo.
    await new Promise((resolve) => setTimeout(resolve, 30));
    try {
      props.onArtworkChange(await openPicture(file, file.name));
    } catch {
      setUploadError("That image couldn't be opened. Please try another file.");
    } finally {
      props.onLoadingChange(false);
    }
  }

  return (
    <Section title="1. Your artwork" description="Upload your picture, then drag it on the preview to place it.">
      {props.suggestSpineWrap ? (
        <Notice tone="warning">
          <p>This picture isn&rsquo;t big enough to print full covers sharply, but it would work well as spine wraps.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className="bg-brass px-3 py-1 text-sm text-night" onClick={() => props.onProductChange("spineWrap")}>
              Switch to spine wrap
            </button>
            <button type="button" className={smallButtonClass} onClick={props.onDismissSpineWrapSuggestion}>
              Keep full covers
            </button>
          </div>
        </Notice>
      ) : null}

      <div className="flex flex-col gap-2">
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png"
          className="hidden"
          onChange={(event) => {
            void handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={props.loading}
          onClick={() => fileInput.current?.click()}
          className="flex items-center justify-center gap-2 bg-brass px-4 py-1.5 text-sm text-night hover:bg-brass/85 disabled:opacity-70"
        >
          {props.loading ? (
            <>
              <Spinner className="h-4 w-4" /> Loading your image…
            </>
          ) : (
            "Upload your artwork"
          )}
        </button>
        <p className="text-xs text-ash">
          {props.loading
            ? "Large photos can take a few seconds."
            : artwork.isSample
            ? "Showing sample artwork. Upload a JPG or PNG to use your own."
            : `Using ${artwork.name} (${artwork.widthPx} × ${artwork.heightPx} px).`}
        </p>
        {uploadError ? <p className="text-xs text-red-300">{uploadError}</p> : null}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-xs uppercase tracking-[0.2em] text-ash">Position</span>
        <p className="text-sm text-ash">Drag the picture on the preview to move it. Pinch, scroll or use the buttons to zoom.</p>
        <div className="flex gap-2">
          <button type="button" className={smallButtonClass} onClick={() => props.onZoom(1 / 1.15)}>
            − Zoom out
          </button>
          <button type="button" className={smallButtonClass} onClick={() => props.onZoom(1.15)}>
            + Zoom in
          </button>
          <button type="button" className={smallButtonClass} onClick={props.onRecenter}>
            Recenter
          </button>
        </div>
      </div>

      {dpi !== null ? (
        isLowRes ? (
          <Notice tone="warning">
            <p className="mb-2">
              At this size the picture prints at about <strong>{Math.round(dpi)} DPI</strong>. We recommend at least {minDpi} DPI,
              so it may look blurry. Zoom out or upload a larger image for a sharper print.
            </p>
            <Agreement checked={props.lowResAccepted} onChange={props.onLowResAcceptedChange}>
              {AGREEMENT_WORDING.lowres}
            </Agreement>
          </Notice>
        ) : (
          <Notice tone="success">Print sharpness: about {Math.round(dpi)} DPI. Looks good.</Notice>
        )
      ) : null}

    </Section>
  );
}
