/**
 * Placing a continuous artwork over the books: zoom, pan, recenter and print resolution (SPEC §5.3, §5.4).
 *
 * A placement is stored physically: how many millimetres one image pixel covers, and where the
 * image's centre sits in view coordinates (see stack.ts). That way adding or resizing books never
 * moves the picture by itself; `normalizePlacement` only nudges it as little as needed to keep the
 * required area covered.
 */
import type { LayoutSettings } from "./settings";
import { DEFAULT_ARRANGEMENT, computeStack, rectHeight, rectWidth, viewArea, type Arrangement, type Product, type Rect } from "./stack";
import type { Book } from "./books";

export type ImageSize = { widthPx: number; heightPx: number };

export type Placement = {
  /** Physical size of one image pixel when printed. Bigger = more zoomed in. */
  mmPerPx: number;
  centerXMm: number;
  centerYMm: number;
};

const MM_PER_INCH = 25.4;

/** The smallest scale at which the image still covers the whole required area. */
export function minMmPerPx(image: ImageSize, area: Rect): number {
  return Math.max(rectWidth(area) / image.widthPx, rectHeight(area) / image.heightPx);
}

export function maxMmPerPx(image: ImageSize, area: Rect, settings: LayoutSettings): number {
  return minMmPerPx(image, area) * settings.maxZoom;
}

/** Where the image sits on the shelf for a given placement. */
export function imageRect(placement: Placement, image: ImageSize): Rect {
  const halfWidth = (image.widthPx * placement.mmPerPx) / 2;
  const halfHeight = (image.heightPx * placement.mmPerPx) / 2;
  return {
    left: placement.centerXMm - halfWidth,
    right: placement.centerXMm + halfWidth,
    bottom: placement.centerYMm - halfHeight,
    top: placement.centerYMm + halfHeight,
  };
}

/**
 * Keeps a placement valid: zoom within limits, and the image covering the whole area.
 * Called after every drag, pinch or book change, so the artwork never leaves a gap.
 */
export function normalizePlacement(
  placement: Placement,
  image: ImageSize,
  area: Rect,
  settings: LayoutSettings,
): Placement {
  const mmPerPx = clamp(placement.mmPerPx, minMmPerPx(image, area), maxMmPerPx(image, area, settings));
  const halfWidth = (image.widthPx * mmPerPx) / 2;
  const halfHeight = (image.heightPx * mmPerPx) / 2;
  return {
    mmPerPx,
    centerXMm: clamp(placement.centerXMm, area.right - halfWidth, area.left + halfWidth),
    centerYMm: clamp(placement.centerYMm, area.top - halfHeight, area.bottom + halfHeight),
  };
}

/** First placement for a new image: as small as possible, centred left-to-right, resting on the shelf. */
export function initialPlacement(image: ImageSize, area: Rect, settings: LayoutSettings): Placement {
  const mmPerPx = minMmPerPx(image, area);
  return normalizePlacement(
    {
      mmPerPx,
      centerXMm: (area.left + area.right) / 2,
      centerYMm: area.bottom + (image.heightPx * mmPerPx) / 2,
    },
    image,
    area,
    settings,
  );
}

/** The Recenter button: keep the zoom, centre the image on the area. */
export function recenterPlacement(
  placement: Placement,
  image: ImageSize,
  area: Rect,
  settings: LayoutSettings,
): Placement {
  return normalizePlacement(
    { ...placement, centerXMm: (area.left + area.right) / 2, centerYMm: (area.bottom + area.top) / 2 },
    image,
    area,
    settings,
  );
}

/** Dragging: move the image by a distance in millimetres. */
export function panPlacement(
  placement: Placement,
  dxMm: number,
  dyMm: number,
  image: ImageSize,
  area: Rect,
  settings: LayoutSettings,
): Placement {
  return normalizePlacement(
    { ...placement, centerXMm: placement.centerXMm + dxMm, centerYMm: placement.centerYMm + dyMm },
    image,
    area,
    settings,
  );
}

/**
 * Pinch or scroll zoom around a point (e.g. under the fingers), so that point stays put.
 * `factor` > 1 zooms in, < 1 zooms out.
 */
export function zoomPlacement(
  placement: Placement,
  factor: number,
  anchor: { xMm: number; yMm: number },
  image: ImageSize,
  area: Rect,
  settings: LayoutSettings,
): Placement {
  const mmPerPx = placement.mmPerPx * factor;
  return normalizePlacement(
    {
      mmPerPx,
      centerXMm: anchor.xMm + (placement.centerXMm - anchor.xMm) * factor,
      centerYMm: anchor.yMm + (placement.centerYMm - anchor.yMm) * factor,
    },
    image,
    area,
    settings,
  );
}

/** Printed resolution in dots per inch for a placement. */
export function effectiveDpi(placement: Placement): number {
  return MM_PER_INCH / placement.mmPerPx;
}

/** True when the customer must tick "I understand this may print blurry" (SPEC §5.4). */
export function isLowResolution(placement: Placement, settings: LayoutSettings): boolean {
  return effectiveDpi(placement) < settings.minDpi;
}

/** Best resolution the image can print at for a product, i.e. at the smallest zoom that covers everything. */
export function bestDpiFor(
  image: ImageSize,
  books: Book[],
  product: Product,
  settings: LayoutSettings,
  arrangement: Arrangement = DEFAULT_ARRANGEMENT,
): number {
  const area = viewArea(computeStack(books, settings, arrangement), product, settings);
  return MM_PER_INCH / minMmPerPx(image, area);
}

/**
 * SPEC §5.4: if the image is too small to cover full covers sharply, but would be fine as spine
 * wraps, the designer offers to switch to Spine wrap.
 */
export function shouldSuggestSpineWrap(
  image: ImageSize,
  books: Book[],
  settings: LayoutSettings,
  arrangement: Arrangement = DEFAULT_ARRANGEMENT,
): boolean {
  return (
    bestDpiFor(image, books, "fullCover", settings, arrangement) < settings.minDpi &&
    bestDpiFor(image, books, "spineWrap", settings, arrangement) >= settings.minDpi
  );
}

/**
 * The part of the image (in pixels, measured from the image's top-left corner) that lands inside
 * a region given in view coordinates (`toView`). Used to cut each book's cover out of the shared artwork for printing.
 */
export function pixelCrop(placement: Placement, image: ImageSize, region: Rect) {
  const rect = imageRect(placement, image);
  return {
    x: (region.left - rect.left) / placement.mmPerPx,
    y: (rect.top - region.top) / placement.mmPerPx,
    width: rectWidth(region) / placement.mmPerPx,
    height: rectHeight(region) / placement.mmPerPx,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
