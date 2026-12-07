import {
  imageRect,
  pointToView,
  spineTextAngle,
  type Placement,
  type SpineTextDirection,
  type Stack,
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
  spineLabels: string[];
  spineSizeMm: number;
  spineDirection: SpineTextDirection;
};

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

export function SceneText(props: SceneProps) {
  const { stack, font, textColor, title } = props;
  const orientation = stack.arrangement.orientation;
  const textStyle = { fontFamily: font.family, fontWeight: font.weight };

  return (
    <g fill={textColor} style={textStyle}>
      {title ? (
        <text x={title.center.xMm} textAnchor="middle" fontSize={title.sizeMm}>
          {title.lines.map((line, index) => {
            const offset = ((title.lines.length - 1) / 2 - index) * title.sizeMm * LINE_HEIGHT;
            return (
              <tspan key={index} x={title.center.xMm} y={-(title.center.yMm + offset)} dominantBaseline="central">
                {line || " "}
              </tspan>
            );
          })}
        </text>
      ) : null}

      {stack.spines.map((spine, index) => {
        const label = props.spineLabels[index];
        if (!label) return null;
        const direction = props.spineDirection;
        // Anchor near the bottom of the book, in book coordinates, then turn it into the view.
        const alongMm = spine.bottomMm + SPINE_TEXT_INSET_MM + (direction === "across" ? (props.spineSizeMm * LINE_HEIGHT) / 2 : 0);
        const anchor = pointToView({ xMm: (spine.leftMm + spine.rightMm) / 2, yMm: alongMm }, orientation);
        const x = anchor.xMm;
        const y = -anchor.yMm;
        return (
          <text
            key={spine.index}
            x={x}
            y={y}
            textAnchor={direction === "down" ? "end" : direction === "up" ? "start" : "middle"}
            dominantBaseline="central"
            fontSize={props.spineSizeMm}
            transform={`rotate(${spineTextAngle(orientation, direction)} ${x} ${y})`}
          >
            {label}
          </text>
        );
      })}
    </g>
  );
}
