import { imageRect, sceneTextLines, type Placement, type Stack, type TextDesign } from "@/lib/layout";
import type { CoverFont } from "./fonts";
import { SvgTextLine } from "./SheetSvg";
import type { Artwork } from "./types";

export type SceneProps = TextDesign & {
  stack: Stack;
  artwork: Artwork;
  placement: Placement;
  font: CoverFont;
  textColor: string;
};

/**
 * The artwork and all the text, drawn in view coordinates (millimetres) with SVG's y pointing down:
 * a point (x, y) in view coordinates is drawn at (x, -y). The print sheets use the same text lines
 * (src/lib/layout/drawing.ts), so they always match.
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
  const { font } = props;
  return (
    <g fill={props.textColor} style={{ fontFamily: font.family, fontWeight: font.weight }}>
      {sceneTextLines(props.stack, props).map((line, index) => (
        <SvgTextLine key={index} line={line} />
      ))}
    </g>
  );
}
