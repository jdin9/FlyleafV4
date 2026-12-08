import {
  imageRect,
  pointToView,
  spineTextAngle,
  type Placement,
  type SpineTextDirection,
  type Stack,
  type SpineTextPosition,
  type TextAlign,
} from "@/lib/layout";
import type { CoverFont } from "./fonts";
import { LINE_HEIGHT } from "./measure";
import type { Artwork, TitleBlock } from "./types";

/** Spine text sits this far from the bottom of the book, and stays this far from the top. */
export const SPINE_TEXT_INSET_MM = 12;

export type SceneProps = {
  stack: Stack;
  artwork: Artwork;
  placement: Placement;
  font: CoverFont;
  textColor: string;
  title: TitleBlock | null;
  /** The lines of text on each spine (more than one only when written across the spine). */
  spineLines: string[][];
  spineSizeMm: number;
  spineDirection: SpineTextDirection;
  spineAlign: TextAlign;
  spinePosition: SpineTextPosition;
};

type SceneTextProps = SceneProps & {
  /** Draw only this book's spine text (on its print sheet). */
  onlySpine?: number;
  /** Leave out the title (it's drawn separately on a print sheet). */
  hideTitle?: boolean;
  /** Leave out all spine text. */
  hideSpines?: boolean;
};

const ANCHOR: Record<TextAlign, "start" | "middle" | "end"> = { left: "start", center: "middle", right: "end" };
/** Keeps text written across a spine off the very edges of the spine. */
export const SPINE_EDGE_MM = 1;

/**
 * The artwork and all the text, drawn in view coordinates (millimetres) with SVG's y pointing down:
 * a point (x, y) in view coordinates is drawn at (x, -y). The editing preview and the print sheet
 * previews both draw this, so they always match.
 */
export function SceneArtwork({ artwork, placement }: Pick<SceneProps, "artwork" | "placement">) {
  const art = imageRect(placement, artwork);
  return (
    <image
      href={artwork.previewUrl}
      x={art.left}
      y={-art.top}
      width={art.right - art.left}
      height={art.top - art.bottom}
      preserveAspectRatio="none"
    />
  );
}

export function SceneText(props: SceneTextProps) {
  const { stack, font, textColor, title } = props;
  const orientation = stack.arrangement.orientation;
  const textStyle = { fontFamily: font.family, fontWeight: font.weight };

  return (
    <g fill={textColor} style={textStyle}>
      {title && !props.hideTitle ? (
        <text textAnchor={ANCHOR[title.align]} fontSize={title.sizeMm}>
          {title.lines.map((line, index) => {
            const offset = ((title.lines.length - 1) / 2 - index) * title.sizeMm * LINE_HEIGHT;
            const x =
              title.align === "left"
                ? title.center.xMm - title.widthMm / 2
                : title.align === "right"
                  ? title.center.xMm + title.widthMm / 2
                  : title.center.xMm;
            return (
              <tspan key={index} x={x} y={-(title.center.yMm + offset)} dominantBaseline="central">
                {line || " "}
              </tspan>
            );
          })}
        </text>
      ) : null}

      {stack.spines.map((spine, index) => {
        if (props.hideSpines || (props.onlySpine !== undefined && props.onlySpine !== spine.index)) return null;
        const lines = props.spineLines[index] ?? [];
        if (!lines.some((line) => line !== "")) return null;
        const direction = props.spineDirection;
        const angle = spineTextAngle(orientation, direction);
        const lineMm = props.spineSizeMm * LINE_HEIGHT;
        const middle = (spine.leftMm + spine.rightMm) / 2;
        // Along the book: near the bottom, the middle, or near the top of this book.
        const position = props.spinePosition;
        const bookBottom = spine.bottomMm + SPINE_TEXT_INSET_MM;
        const bookTop = spine.bottomMm + spine.heightMm - SPINE_TEXT_INSET_MM;
        const bookMiddle = spine.bottomMm + spine.heightMm / 2;

        if (direction !== "across") {
          // Along the spine: each line lines up at the chosen end (or middle) of the book, and the lines sit
          // side by side across the spine, the first line on the right when reading downward.
          const sign = direction === "down" ? 1 : -1;
          return (
            <g key={spine.index}>
              {lines.map((line, lineIndex) => {
                const x = middle + sign * ((lines.length - 1) / 2 - lineIndex) * lineMm;
                const along = position === "bottom" ? bookBottom : position === "top" ? bookTop : bookMiddle;
                const anchor = pointToView({ xMm: x, yMm: along }, orientation);
                return (
                  <text
                    key={lineIndex}
                    x={anchor.xMm}
                    y={-anchor.yMm}
                    textAnchor={
                      position === "middle"
                        ? "middle"
                        : (position === "bottom") === (direction === "down")
                          ? "end"
                          : "start"
                    }
                    dominantBaseline="central"
                    fontSize={props.spineSizeMm}
                    transform={`rotate(${angle} ${anchor.xMm} ${-anchor.yMm})`}
                  >
                    {line}
                  </text>
                );
              })}
            </g>
          );
        }

        // Across the spine: up to three lines, stacked upward from near the bottom of the book.
        const x =
          props.spineAlign === "left"
            ? spine.leftMm + SPINE_EDGE_MM
            : props.spineAlign === "right"
              ? spine.rightMm - SPINE_EDGE_MM
              : middle;
        return (
          <g key={spine.index}>
            {lines.map((line, lineIndex) => {
              const blockMm = lines.length * lineMm;
              const blockBottom =
                position === "bottom" ? bookBottom : position === "top" ? bookTop - blockMm : bookMiddle - blockMm / 2;
              const along = blockBottom + (lines.length - lineIndex - 0.5) * lineMm;
              const anchor = pointToView({ xMm: x, yMm: along }, orientation);
              return (
                <text
                  key={lineIndex}
                  x={anchor.xMm}
                  y={-anchor.yMm}
                  textAnchor={ANCHOR[props.spineAlign]}
                  dominantBaseline="central"
                  fontSize={props.spineSizeMm}
                  transform={`rotate(${angle} ${anchor.xMm} ${-anchor.yMm})`}
                >
                  {line}
                </text>
              );
            })}
          </g>
        );
      })}
    </g>
  );
}
