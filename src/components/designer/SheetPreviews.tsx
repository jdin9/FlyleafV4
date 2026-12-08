"use client";

import {
  buildSheet,
  choosePaper,
  flatCoverSize,
  layoutSheet,
  type LayoutSettings,
  type PaperSize,
  type PlacedSpine,
  type Product,
  type SheetLayout,
} from "@/lib/layout";
import type { SceneProps } from "./Scene";
import { SheetSvg } from "./SheetSvg";
import { Segmented } from "./ui";

type Props = SceneProps & {
  product: Product;
  settings: LayoutSettings;
  /** The admin's paper sizes; only switched-on sizes are used. */
  papers: PaperSize[];
  /** Spine wrap: the plain colour of the covers beyond the 2 cm wrap, out to the paper's edges. */
  coverColor: string;
  /** Draw a thin line where the text area ends, 2 cm onto each cover. */
  textBorder: boolean;
  borderColor: string;
  onProductChange: (product: Product) => void;
  onCoverColorChange: (color: string) => void;
  onTextBorderChange: (on: boolean) => void;
  onBorderColorChange: (color: string) => void;
};

const colorInputClass = "h-8 w-10 shrink-0 cursor-pointer border border-line bg-transparent";

/**
 * A preview of the print sheet for every book (SPEC §6): back cover, spine and front cover cut from
 * the shared artwork, the cover colour around a spine wrap, fold marks and the order label. Drawn from the
 * same shape list as the print file (src/lib/layout/drawing.ts).
 */
export function SheetPreviews(props: Props) {
  const { stack, product, settings } = props;
  return (
    <section className="border border-line bg-coal/60 p-4">
      <h2 className="font-display text-lg">Print preview</h2>
      <p className="mt-1 text-sm text-ash">
        One sheet per book, as it will be printed: back cover on the left, spine in the middle, front cover on the right.
        Green marks show where to fold. On full covers the picture carries on past the cover to the edge of the paper. A spine
        wrap still wraps the whole book: past the 2 cm of picture, the covers are a plain colour you choose. The SAMPLE mark is
        removed once you order.
      </p>
      <div className="mt-3 flex flex-wrap items-end gap-x-6 gap-y-3 border-y border-line py-3">
        <div className="flex min-w-64 flex-col gap-1">
          <span className="text-xs text-ash">What gets printed</span>
          <Segmented
            label="Product"
            value={product}
            onChange={props.onProductChange}
            options={[
              { value: "fullCover", label: "Full cover", hint: "back, spine & front" },
              { value: "spineWrap", label: "Spine wrap", hint: "spine + 2 cm each side" },
            ]}
          />
        </div>
        {product === "spineWrap" ? (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="color"
              value={props.coverColor}
              onChange={(event) => props.onCoverColorChange(event.target.value)}
              className={colorInputClass}
              aria-label="Cover colour"
            />
            <span>
              Cover colour
              <span className="block text-xs text-ash">The front and back covers, past the 2 cm of picture.</span>
            </span>
          </label>
        ) : null}
        <div className="flex items-center gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={props.textBorder}
              onChange={(event) => props.onTextBorderChange(event.target.checked)}
              className="h-4 w-4 accent-[var(--brass)]"
            />
            <span>
              Text border
              <span className="block text-xs text-ash">A fine line where the text area ends, 2 cm onto each cover.</span>
            </span>
          </label>
          {props.textBorder ? (
            <input
              type="color"
              value={props.borderColor}
              onChange={(event) => props.onBorderColorChange(event.target.value)}
              className={colorInputClass}
              aria-label="Text border colour"
              title="Text border colour"
            />
          ) : null}
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {stack.spines.map((spine) => {
          const choice = choosePaper(flatCoverSize(spine), props.papers, settings);
          return (
            <figure key={spine.index} className="flex flex-col gap-2">
              <figcaption className="flex justify-between gap-2 text-sm">
                <span>Book {spine.index + 1}</span>
                <span className="text-ash">{choice ? choice.paper.name : "Too big for our paper"}</span>
              </figcaption>
              {choice ? (
                <Sheet {...props} spine={spine} sheet={layoutSheet(spine, choice, settings)} />
              ) : (
                <p className="border border-line bg-night/40 p-4 text-sm text-ash">
                  This cover is bigger than the largest paper we print on. Please check the measurements.
                </p>
              )}
            </figure>
          );
        })}
      </div>
    </section>
  );
}

function Sheet(props: Props & { spine: PlacedSpine; sheet: SheetLayout }) {
  const { spine, sheet, stack } = props;
  const drawing = buildSheet(
    stack,
    spine,
    sheet,
    props.settings,
    { ...props, image: props.artwork },
    { watermark: true, label: `Order #—— · Book ${spine.index + 1} of ${stack.spines.length}` },
  );
  return <SheetSvg drawing={drawing} imageHref={props.artwork.previewUrl} font={props.font} label={`Print sheet for book ${spine.index + 1}`} />;
}
