import { useId } from "react";
import type { Matrix, SheetDrawing, SheetShape, TextLine } from "@/lib/layout";
import type { CoverFont } from "./fonts";

const LABEL_FONT = "var(--font-inter), sans-serif";
const matrix = (m: Matrix | null) => (m ? `matrix(${m.join(" ")})` : undefined);

/** One line of text, drawn the same way in the editing preview and on the sheets. */
export function SvgTextLine({ line, ...rest }: { line: TextLine } & React.SVGProps<SVGTextElement>) {
  return (
    <text
      x={line.x}
      y={line.y}
      textAnchor={line.anchor}
      dominantBaseline="central"
      fontSize={line.sizeMm}
      transform={line.angle ? `rotate(${line.angle} ${line.x} ${line.y})` : undefined}
      {...rest}
    >
      {line.text}
    </text>
  );
}

/** Draws a print sheet from its shape list (see src/lib/layout/drawing.ts), the same list the PDF is made from. */
export function SheetSvg({ drawing, imageHref, font, label }: { drawing: SheetDrawing; imageHref: string; font: CoverFont; label: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      viewBox={`0 0 ${drawing.widthMm} ${drawing.heightMm}`}
      className="w-full border border-line bg-white"
      role="img"
      aria-label={label}
    >
      {drawing.shapes.map((shape, index) => (
        <Shape key={index} shape={shape} clipId={`${id}-${index}`} imageHref={imageHref} font={font} />
      ))}
    </svg>
  );
}

function Shape({ shape, clipId, imageHref, font }: { shape: SheetShape; clipId: string; imageHref: string; font: CoverFont }) {
  switch (shape.kind) {
    case "rect":
      return <rect x={shape.x} y={shape.y} width={shape.width} height={shape.height} fill={shape.fill} />;
    case "line":
      return (
        <line
          x1={shape.x1}
          y1={shape.y1}
          x2={shape.x2}
          y2={shape.y2}
          stroke={shape.color}
          strokeWidth={shape.widthMm}
          transform={matrix(shape.transform)}
        />
      );
    case "image":
    case "text": {
      const clip = shape.clip;
      const inner =
        shape.kind === "image" ? (
          <image href={imageHref} x={shape.x} y={shape.y} width={shape.width} height={shape.height} preserveAspectRatio="none" />
        ) : (
          <SvgTextLine
            line={shape.line}
            fill={shape.color}
            opacity={shape.opacity}
            fontWeight={shape.bold ? 700 : shape.font === "cover" ? font.weight : undefined}
            letterSpacing={shape.letterSpacingEm ? `${shape.letterSpacingEm}em` : undefined}
            style={{ fontFamily: shape.font === "cover" ? font.family : LABEL_FONT }}
          />
        );
      return (
        <g transform={matrix(shape.transform)}>
          {clip ? (
            <>
              <clipPath id={clipId} clipPathUnits="userSpaceOnUse">
                <rect x={clip.x} y={clip.y} width={clip.width} height={clip.height} />
              </clipPath>
              <g clipPath={`url(#${clipId})`}>{inner}</g>
            </>
          ) : (
            inner
          )}
        </g>
      );
    }
  }
}
