"use client";

import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { imageRect, printedRegion, type LayoutSettings, type Placement, type Product, type Rect, type Stack } from "@/lib/layout";
import type { CoverFont } from "./fonts";
import { LINE_HEIGHT } from "./measure";
import type { Artwork } from "./types";

/** Spine text ends this far above the bottom of the book, and stays this far below the top. */
export const SPINE_TEXT_INSET_MM = 12;
/** Space shown around the artwork area in the preview. */
const MARGIN_MM = 12;

type Props = {
  stack: Stack;
  area: Rect;
  product: Product;
  settings: LayoutSettings;
  artwork: Artwork;
  placement: Placement;
  font: CoverFont;
  textColor: string;
  title: { lines: string[]; sizeMm: number; centerYMm: number } | null;
  spineLabels: string[];
  spineSizeMm: number;
  onPan: (dxMm: number, dyMm: number) => void;
  onZoom: (factor: number, anchor: { xMm: number; yMm: number }) => void;
};

/**
 * The flat editing view (SPEC §5.6): the books side by side with the artwork behind them, drawn
 * to scale in millimetres. Drag to move the artwork; pinch or scroll to zoom.
 */
export function Preview(props: Props) {
  const { stack, area, product, settings, artwork, placement, font, textColor } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const callbacks = useRef({ onPan: props.onPan, onZoom: props.onZoom });
  useEffect(() => {
    callbacks.current = { onPan: props.onPan, onZoom: props.onZoom };
  });

  // The visible window in shelf millimetres. SVG y runs downward, the shelf's y runs upward.
  const view = {
    left: area.left - MARGIN_MM,
    width: area.right - area.left + 2 * MARGIN_MM,
    top: area.top + MARGIN_MM,
    height: area.top - area.bottom + 2 * MARGIN_MM,
  };
  const svgY = (shelfY: number) => view.top - shelfY;

  /** Converts a point on screen into shelf millimetres, allowing for letterboxing. */
  const toShelf = useRef<(clientX: number, clientY: number) => { xMm: number; yMm: number; mmPerPx: number }>(
    () => ({ xMm: 0, yMm: 0, mmPerPx: 1 }),
  );
  useEffect(() => {
    toShelf.current = (clientX, clientY) => {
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
      const anchor = toShelf.current(event.clientX, event.clientY);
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
      const { mmPerPx } = toShelf.current(current.x, current.y);
      props.onPan((current.x - previous.x) * mmPerPx, -(current.y - previous.y) * mmPerPx);
    } else {
      // Two fingers: zoom by how much the distance between them changed, around their midpoint.
      const other = others[0][1];
      const before = Math.hypot(previous.x - other.x, previous.y - other.y);
      const after = Math.hypot(current.x - other.x, current.y - other.y);
      if (before > 0) {
        const anchor = toShelf.current((current.x + other.x) / 2, (current.y + other.y) / 2);
        props.onZoom(after / before, anchor);
      }
    }
    pointers.current.set(event.pointerId, current);
  }

  function handlePointerUp(event: ReactPointerEvent<SVGSVGElement>) {
    pointers.current.delete(event.pointerId);
  }

  const art = imageRect(placement, artwork);
  const regions = stack.spines.map((spine) => printedRegion(spine, product, settings));

  return (
    <svg
      ref={svgRef}
      viewBox={`${view.left} 0 ${view.width} ${view.height}`}
      className="h-full w-full cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      role="img"
      aria-label="Preview of your book covers. Drag to move the artwork, pinch or scroll to zoom."
    >
      <defs>
        <mask id="printed-area">
          <rect x={view.left} y={0} width={view.width} height={view.height} fill="white" />
          {regions.map((region, index) => (
            <rect key={index} x={region.left} y={svgY(region.top)} width={region.right - region.left} height={region.top - region.bottom} fill="black" />
          ))}
        </mask>
      </defs>

      <image href={artwork.url} x={art.left} y={svgY(art.top)} width={art.right - art.left} height={art.top - art.bottom} preserveAspectRatio="none" />

      {/* Lightly grey out artwork that won't be printed. */}
      <rect x={view.left} y={0} width={view.width} height={view.height} fill="#1b0a10" opacity={0.6} mask="url(#printed-area)" />

      {/* The gaps between books on the shelf. */}
      {stack.spines.slice(1).map((spine, index) => {
        const previous = stack.spines[index];
        return (
          <rect key={spine.index} x={previous.rightMm} y={svgY(area.top)} width={spine.leftMm - previous.rightMm} height={area.top} fill="#1b0a10" />
        );
      })}

      {/* SAMPLE watermark. */}
      <text
        x={view.left + view.width / 2}
        y={view.height / 2}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={Math.min(view.height * 0.22, view.width * 0.18)}
        fontWeight={700}
        letterSpacing="0.15em"
        fill="#ffffff"
        opacity={0.14}
        transform={`rotate(-18 ${view.left + view.width / 2} ${view.height / 2})`}
        style={{ fontFamily: "var(--font-inter), sans-serif" }}
      >
        SAMPLE
      </text>

      {/* Title across the spines. */}
      {props.title ? (
        <text
          x={stack.rowWidthMm / 2}
          textAnchor="middle"
          fill={textColor}
          fontSize={props.title.sizeMm}
          style={{ fontFamily: font.family, fontWeight: font.weight }}
        >
          {props.title.lines.map((line, index) => {
            const count = props.title!.lines.length;
            const lineCenter = props.title!.centerYMm + ((count - 1) / 2 - index) * props.title!.sizeMm * LINE_HEIGHT;
            return (
              <tspan key={index} x={stack.rowWidthMm / 2} y={svgY(lineCenter)} dominantBaseline="central">
                {line || " "}
              </tspan>
            );
          })}
        </text>
      ) : null}

      {/* Text on each spine, reading top to bottom. */}
      {stack.spines.map((spine, index) => {
        const label = props.spineLabels[index];
        if (!label) return null;
        const x = (spine.leftMm + spine.rightMm) / 2;
        const y = svgY(SPINE_TEXT_INSET_MM);
        return (
          <text
            key={spine.index}
            x={x}
            y={y}
            textAnchor="end"
            dominantBaseline="central"
            fill={textColor}
            fontSize={props.spineSizeMm}
            transform={`rotate(90 ${x} ${y})`}
            style={{ fontFamily: font.family, fontWeight: font.weight }}
          >
            {label}
          </text>
        );
      })}

      {/* Book outlines and green fold lines. */}
      {stack.spines.map((spine, index) => {
        const region = regions[index];
        return (
          <g key={spine.index} fill="none">
            <rect x={spine.leftMm} y={svgY(spine.heightMm)} width={spine.spineMm} height={spine.heightMm} stroke="#f3e8de" strokeOpacity={0.55} strokeWidth={0.4} />
            <g stroke="#3ecf8e" strokeWidth={0.35}>
              <line x1={spine.leftMm} x2={spine.leftMm} y1={svgY(0)} y2={svgY(spine.heightMm)} />
              <line x1={spine.rightMm} x2={spine.rightMm} y1={svgY(0)} y2={svgY(spine.heightMm)} />
              <line x1={region.left} x2={region.right} y1={svgY(spine.heightMm)} y2={svgY(spine.heightMm)} strokeDasharray="2 1.5" strokeOpacity={0.7} />
            </g>
          </g>
        );
      })}

      {/* Shelf line. */}
      <line x1={view.left} x2={view.left + view.width} y1={svgY(0)} y2={svgY(0)} stroke="#f3e8de" strokeOpacity={0.35} strokeWidth={0.4} />
    </svg>
  );
}
