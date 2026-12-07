"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { pointToView, printedRegion, spineRect, toView, type LayoutSettings, type Product, type Rect } from "@/lib/layout";
import { SceneArtwork, SceneText, type SceneProps } from "./Scene";

/** Space shown around the artwork area in the preview. */
const MARGIN_MM = 12;

type Props = SceneProps & {
  /** The artwork area in view coordinates. */
  area: Rect;
  product: Product;
  settings: LayoutSettings;
  loading: boolean;
  onPan: (dxMm: number, dyMm: number) => void;
  onZoom: (factor: number, anchor: { xMm: number; yMm: number }) => void;
};

/**
 * The flat editing view (SPEC §5.6): the books standing side by side, or lying in a pile, with the
 * artwork behind them, drawn to scale in millimetres. Drag to move the artwork; pinch or scroll to zoom.
 */
export function Preview(props: Props) {
  const { stack, area, product, settings } = props;
  const orientation = stack.arrangement.orientation;
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const callbacks = useRef({ onPan: props.onPan, onZoom: props.onZoom });
  useEffect(() => {
    callbacks.current = { onPan: props.onPan, onZoom: props.onZoom };
  });

  // The visible window in view millimetres. SVG y runs downward, the view's y runs upward.
  const view = {
    left: area.left - MARGIN_MM,
    width: area.right - area.left + 2 * MARGIN_MM,
    top: area.top + MARGIN_MM,
    height: area.top - area.bottom + 2 * MARGIN_MM,
  };

  /** Converts a point on screen into view millimetres, allowing for letterboxing. */
  const toViewMm = useRef<(clientX: number, clientY: number) => { xMm: number; yMm: number; mmPerPx: number }>(
    () => ({ xMm: 0, yMm: 0, mmPerPx: 1 }),
  );
  useEffect(() => {
    toViewMm.current = (clientX, clientY) => {
      const box = svgRef.current?.getBoundingClientRect();
      if (!box || box.width === 0) return { xMm: 0, yMm: 0, mmPerPx: 1 };
      const mmPerPx = Math.max(view.width / box.width, view.height / box.height);
      const offsetX = (box.width - view.width / mmPerPx) / 2;
      const offsetY = (box.height - view.height / mmPerPx) / 2;
      return {
        xMm: view.left + (clientX - box.left - offsetX) * mmPerPx,
        yMm: view.top - (clientY - box.top - offsetY) * mmPerPx,
        mmPerPx,
      };
    };
  });

  // Scroll-wheel zoom needs a non-passive listener so the page doesn't scroll instead.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const anchor = toViewMm.current(event.clientX, event.clientY);
      callbacks.current.onZoom(Math.exp(-event.deltaY * 0.0015), anchor);
    };
    svg.addEventListener("wheel", onWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onWheel);
  }, []);

  function handlePointerDown(event: ReactPointerEvent<SVGSVGElement>) {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  function handlePointerMove(event: ReactPointerEvent<SVGSVGElement>) {
    const previous = pointers.current.get(event.pointerId);
    if (!previous) return;
    const others = [...pointers.current.entries()].filter(([id]) => id !== event.pointerId);
    const current = { x: event.clientX, y: event.clientY };

    if (others.length === 0) {
      const { mmPerPx } = toViewMm.current(current.x, current.y);
      props.onPan((current.x - previous.x) * mmPerPx, -(current.y - previous.y) * mmPerPx);
    } else {
      // Two fingers: zoom by how much the distance between them changed, around their midpoint.
      const other = others[0][1];
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(current.x - other.x, current.y - other.y);
      if (before > 0) {
        const anchor = toViewMm.current((current.x + other.x) / 2, (current.y + other.y) / 2);
        props.onZoom(after / before, anchor);
      }
    }
    pointers.current.set(event.pointerId, current);
  }

  function handlePointerUp(event: ReactPointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
  }

  // The SVG can show more than the view window when its shape differs, so shading reaches well past it.
  const far = { x: view.left - 2000, y: -view.top - 2000, width: view.width + 4000, height: view.height + 4000 };

  // Books are described in book coordinates; turn each shape into the view before drawing.
  const regions = stack.spines.map((spine) => toView(printedRegion(spine, product, settings), orientation));
  const fromBook = (rect: Rect) => toView(rect, orientation);
  // The whole artwork area back in book coordinates, to size the gap strips between books.
  const areaInBook =
    orientation === "standing" ? area : { left: area.bottom, right: area.top, bottom: -area.right, top: -area.left };

  return (
    <div className="relative h-full w-full">
      <svg
        ref={svgRef}
        viewBox={`${view.left} ${-view.top} ${view.width} ${view.height}`}
        className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        role="img"
        aria-label="Preview of your book covers. Drag to move the artwork, pinch or scroll to zoom."
      >
        <defs>
          <mask id="printed-area" maskUnits="userSpaceOnUse" x={far.x} y={far.y} width={far.width} height={far.height}>
            <rect {...far} fill="white" />
            {regions.map((region, index) => (
              <rect key={index} x={region.left} y={-region.top} width={region.right - region.left} height={region.top - region.bottom} fill="black" />
            ))}
          </mask>
        </defs>

        <SceneArtwork artwork={props.artwork} placement={props.placement} />

        {/* Lightly grey out artwork that won't be printed. */}
        <rect {...far} fill="#1b0a10" opacity={0.6} mask="url(#printed-area)" />

        {/* The gaps between neighbouring books. */}
        {stack.spines.slice(1).map((spine, index) => {
          const previous = stack.spines[index];
          const gap = fromBook({ left: previous.rightMm, right: spine.leftMm, bottom: areaInBook.bottom, top: areaInBook.top });
          return <rect key={spine.index} x={gap.left} y={-gap.top} width={gap.right - gap.left} height={gap.top - gap.bottom} fill="#1b0a10" />;
        })}

        {/* SAMPLE watermark. */}
        <text
          x={view.left + view.width / 2}
          y={-view.top + view.height / 2}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={Math.min(view.height * 0.22, view.width * 0.18)}
          fontWeight={700}
          letterSpacing="0.15em"
          fill="#ffffff"
          opacity={0.14}
          transform={`rotate(-18 ${view.left + view.width / 2} ${-view.top + view.height / 2})`}
          style={{ fontFamily: "var(--font-inter), sans-serif" }}
        >
          SAMPLE
        </text>

        <SceneText {...props} />

        {/* Book outlines and green fold lines. */}
        {stack.spines.map((spine) => {
          const outline = fromBook(spineRect(spine));
          const top = spine.bottomMm + spine.heightMm;
          // A line between two points in book coordinates, as SVG line attributes.
          const line = (x1: number, y1: number, x2: number, y2: number) => {
            const a = pointToView({ xMm: x1, yMm: y1 }, orientation);
            const b = pointToView({ xMm: x2, yMm: y2 }, orientation);
            return { x1: a.xMm, y1: -a.yMm, x2: b.xMm, y2: -b.yMm };
          };
          const regionBook = printedRegion(spine, product, settings);
          return (
            <g key={spine.index} fill="none">
              <rect x={outline.left} y={-outline.top} width={outline.right - outline.left} height={outline.top - outline.bottom} stroke="#f3e8de" strokeOpacity={0.55} strokeWidth={0.4} />
              <g stroke="#3ecf8e" strokeWidth={0.35}>
                <line {...line(spine.leftMm, spine.bottomMm, spine.leftMm, top)} />
                <line {...line(spine.rightMm, spine.bottomMm, spine.rightMm, top)} />
                <line {...line(regionBook.left, top, regionBook.right, top)} strokeDasharray="2 1.5" strokeOpacity={0.7} />
                {spine.bottomMm > 0 ? (
                  <line {...line(regionBook.left, spine.bottomMm, regionBook.right, spine.bottomMm)} strokeDasharray="2 1.5" strokeOpacity={0.7} />
                ) : null}
              </g>
            </g>
          );
        })}

        {/* The shelf, or the table under the pile. */}
        <line x1={view.left} x2={view.left + view.width} y1={0} y2={0} stroke="#f3e8de" strokeOpacity={0.35} strokeWidth={0.4} />
      </svg>

      {props.loading ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-night/75 text-sm text-bone">
          <Spinner />
          Loading your image…
        </div>
      ) : null}
    </div>
  );
}

export function Spinner({ className = "h-6 w-6" }: { className?: string }) {
  return <span aria-hidden className={`${className} inline-block animate-spin border-2 border-bone/25 border-t-brass`} />;
}
