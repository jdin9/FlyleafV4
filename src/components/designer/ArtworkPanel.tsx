"use client";

import { useRef, useState } from "react";
import type { Product } from "@/lib/layout";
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

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setUploadError("Please choose a JPG or PNG image.");
      return;
    }
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      setUploadError(null);
      props.onArtworkChange({ url, widthPx: image.naturalWidth, heightPx: image.naturalHeight, name: file.name, isSample: false });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      setUploadError("That image couldn't be opened. Please try another file.");
    };
    image.src = url;
  }

  return (
    <Section title="2. Cover & artwork" description="Choose what gets printed, then place your picture on the preview.">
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
            handleFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        <button type="button" onClick={() => fileInput.current?.click()} className="bg-brass px-4 py-2 text-night hover:bg-brass/85">
          Upload your artwork
        </button>
        <p className="text-xs text-ash">
          {artwork.isSample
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
            <span className="block text-xs text-ash">Fills any paper left over beyond the covers.</span>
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
