"use client";

import { useRef, useState } from "react";
import type { Product } from "@/lib/layout";
import { Spinner } from "./Preview";
import type { Artwork } from "./types";
import { Agreement, Notice, Section, Segmented, smallButtonClass } from "./ui";

type Props = {
  product: Product;
  artwork: Artwork;
  fillColor: string;
  dpi: number | null;
  minDpi: number;
  lowResAccepted: boolean;
  suggestSpineWrap: boolean;
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onProductChange: (product: Product) => void;
  onFillColorChange: (color: string) => void;
  onArtworkChange: (artwork: Artwork) => void;
  onLowResAcceptedChange: (accepted: boolean) => void;
  onDismissSpineWrapSuggestion: () => void;
  onRecenter: () => void;
  onZoom: (factor: number) => void;
};

export function ArtworkPanel(props: Props) {
  const { product, artwork, dpi, minDpi } = props;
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
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const previewUrl = await makeScreenCopy(image);
      props.onArtworkChange({
        url,
        previewUrl,
        widthPx: image.naturalWidth,
        heightPx: image.naturalHeight,
        name: file.name,
        isSample: false,
      });
    } catch {
      URL.revokeObjectURL(url);
      setUploadError("That image couldn't be opened. Please try another file.");
    } finally {
      props.onLoadingChange(false);
    }
  }

  return (
    <Section title="1. Cover & artwork" description="Choose what gets printed, then place your picture on the preview.">
      <Segmented
        label="Product"
        value={product}
        onChange={props.onProductChange}
        options={[
          { value: "fullCover", label: "Full cover", hint: "back, spine & front" },
          { value: "spineWrap", label: "Spine wrap", hint: "spine + 2 cm each side" },
        ]}
      />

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
              I understand this may print blurry.
            </Agreement>
          </Notice>
        ) : (
          <Notice tone="success">Print sharpness: about {Math.round(dpi)} DPI. Looks good.</Notice>
        )
      ) : null}

      {product === "fullCover" ? (
        <label className="flex items-center justify-between gap-3 text-sm">
          <span>
            Edge colour
            <span className="block text-xs text-ash">Fills any paper your picture doesn’t reach.</span>
          </span>
          <input
            type="color"
            value={props.fillColor}
            onChange={(event) => props.onFillColorChange(event.target.value)}
            className="h-9 w-14 cursor-pointer border border-line bg-transparent"
            aria-label="Edge colour"
          />
        </label>
      ) : null}
    </Section>
  );
}

/** Largest side, in pixels, of the copy used on screen. The original is kept for printing. */
const SCREEN_COPY_MAX_PX = 2400;

/**
 * Makes a smaller copy of a big photo for the preview, so dragging and zooming stay smooth.
 * Small images are used as they are.
 */
async function makeScreenCopy(image: HTMLImageElement): Promise<string> {
  const scale = SCREEN_COPY_MAX_PX / Math.max(image.naturalWidth, image.naturalHeight);
  if (scale >= 1) return image.src;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) return image.src;
  context.fillStyle = "#ffffff"; // transparent parts of a PNG print as white paper
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
  return blob ? URL.createObjectURL(blob) : image.src;
}
