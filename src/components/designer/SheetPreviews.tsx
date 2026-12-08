"use client";

import { useId } from "react";
import {
  DEFAULT_PAPER_SIZES,
  choosePaper,
  coverRegion,
  flatCoverSize,
  layoutSheet,
  pointToView,
  printedRegion,
  textRegion,
  toView,
  type LayoutSettings,
  type PlacedSpine,
  type Product,
  type SheetLayout,
} from "@/lib/layout";
import { SceneArtwork, SceneText, type SceneProps } from "./Scene";
import { Segmented } from "./ui";

type Props = SceneProps & {
  product: Product;
  settings: LayoutSettings;
  /** Full cover: fills any paper the picture doesn't reach. */
  fillColor: string;
  /** Spine wrap: the plain colour of the covers beyond the 2 cm wrap, out to the paper's edges. */
  coverColor: string;
  /** Draw a thin line where the text area ends, 2 cm onto each cover. */
  textBorder: boolean;
  borderColor: string;
  onProductChange: (product: Product) => void;
  onFillColorChange: (color: string) => void;
  onCoverColorChange: (color: string) => void;
  onTextBorderChange: (on: boolean) => void;
  onBorderColorChange: (color: string) => void;
};

const colorInputClass = "h-8 w-10 shrink-0 cursor-pointer border border-line bg-transparent";

/** The border sits this far inside the edge of the text area, so it never lands on a cut edge. */
const TEXT_BORDER_INSET_MM = 1;
const TEXT_BORDER_WIDTH_MM = 0.5;

/**
 * A preview of the print sheet for every book (SPEC §6): back cover, spine and front cover cut from
 * the shared artwork, the edge colour around them, fold marks and the order label. Drawn from the
 * same scene as the editing preview.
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
        {product === "fullCover" ? (
          <label className="flex items-center gap-2 text-sm">
            <input
              type="color"
              value={props.fillColor}
              onChange={(event) => props.onFillColorChange(event.target.value)}
              className={colorInputClass}
              aria-label="Edge colour"
            />
            <span>
              Edge colour
              <span className="block text-xs text-ash">Fills any paper your picture doesn&rsquo;t reach.</span>
            </span>
          </label>
        ) : (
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
        )}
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
          const choice = choosePaper(flatCoverSize(spine), DEFAULT_PAPER_SIZES, settings);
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
  const { spine, sheet, stack, product, settings } = props;
  const id = useId().replace(/:/g, "");
  const orientation = stack.arrangement.orientation;
  // The sheet holds the whole flat cover, whichever product; only the picture's reach differs.
  const region = coverRegion(spine);
  const wrapArea = toView(printedRegion(spine, "spineWrap", settings), orientation);
  const { cover } = sheet;

  // Maps the scene (view coordinates, drawn with y down) onto this sheet so the cover sits upright.
  const e = cover.x - region.left;
  const f = cover.y + region.top;
  const transform = orientation === "standing" ? `translate(${e} ${f})` : `matrix(0 1 -1 0 ${e} ${f})`;
  // The title carries on 2 cm past the spine onto both covers (either product); each book shows only its own spine text.
  const textArea = toView(textRegion(spine, settings), orientation);

  const W = sheet.sheetWidthMm;
  const H = sheet.sheetHeightMm;
  const marks = { stroke: "#3ecf8e", strokeWidth: 0.6 };
  const labelSize = 3.5;
  const label = `Order #—— · Book ${spine.index + 1} of ${stack.spines.length}`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full border border-line bg-white" role="img" aria-label={`Print sheet for book ${spine.index + 1}`}>
      <defs>
        <clipPath id={`${id}-wrap`} clipPathUnits="userSpaceOnUse">
          <rect x={wrapArea.left} y={-wrapArea.top} width={wrapArea.right - wrapArea.left} height={wrapArea.top - wrapArea.bottom} />
        </clipPath>
        <clipPath id={`${id}-spine`} clipPathUnits="userSpaceOnUse">
          <rect x={textArea.left} y={-textArea.top} width={textArea.right - textArea.left} height={textArea.top - textArea.bottom} />
        </clipPath>
      </defs>

      <rect width={W} height={H} fill={product === "fullCover" ? props.fillColor : props.coverColor} />

      {/* Full covers: the picture runs right out to the paper's edges (the extra folds inside the
          cover), and the edge colour only shows where the picture doesn't reach. Spine wraps: the
          picture covers the spine and 2 cm each side; the rest is the cover colour. */}
      <g transform={transform}>
        <g clipPath={product === "fullCover" ? undefined : `url(#${id}-wrap)`}>
          <SceneArtwork artwork={props.artwork} placement={props.placement} />
        </g>
      </g>
      <g transform={transform}>
        <g clipPath={`url(#${id}-spine)`}>
          <SceneText {...props} hideSpines />
        </g>
        <SceneText {...props} hideTitle onlySpine={spine.index} />
        {props.textBorder ? <TextBorder {...props} /> : null}
      </g>

      {/* Fold marks in the margins: the cover edges and both sides of the spine. */}
      {sheet.foldLinesX.map((x, index) => (
        <g key={`x${index}`} {...marks}>
          <line x1={x} x2={x} y1={0} y2={cover.y} />
          <line x1={x} x2={x} y1={cover.y + cover.heightMm} y2={H} />
        </g>
      ))}
      {sheet.foldLinesY.map((y, index) => (
        <g key={`y${index}`} {...marks}>
          <line x1={0} x2={cover.x} y1={y} y2={y} />
          <line x1={cover.x + cover.widthMm} x2={W} y1={y} y2={y} />
        </g>
      ))}

      {/* Order label, so books can't be mixed up when printing and packing. */}
      <rect x={sheet.labelAnchor.x - 1} y={sheet.labelAnchor.y - 1} width={label.length * labelSize * 0.56 + 2} height={labelSize + 2} fill="#ffffff" />
      <text x={sheet.labelAnchor.x} y={sheet.labelAnchor.y + labelSize * 0.8} fontSize={labelSize} fill="#2a1016" style={{ fontFamily: "var(--font-inter), sans-serif" }}>
        {label}
      </text>

      <text
        x={W / 2}
        y={H / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={Math.min(W, H) * 0.2}
        fontWeight={700}
        letterSpacing="0.15em"
        fill="#ffffff"
        opacity={0.25}
        transform={`rotate(-18 ${W / 2} ${H / 2})`}
        style={{ fontFamily: "var(--font-inter), sans-serif" }}
      >
        SAMPLE
      </text>
    </svg>
  );
}

/** Two fine lines running the height of the book, just inside each end of the text area. */
function TextBorder({ spine, stack, settings, borderColor }: Props & { spine: PlacedSpine }) {
  const orientation = stack.arrangement.orientation;
  const area = textRegion(spine, settings);
  return (
    <g stroke={borderColor} strokeWidth={TEXT_BORDER_WIDTH_MM}>
      {[area.left + TEXT_BORDER_INSET_MM, area.right - TEXT_BORDER_INSET_MM].map((x) => {
        const a = pointToView({ xMm: x, yMm: area.bottom }, orientation);
        const b = pointToView({ xMm: x, yMm: area.top }, orientation);
        return <line key={x} x1={a.xMm} y1={-a.yMm} x2={b.xMm} y2={-b.yMm} />;
      })}
    </g>
  );
}
