/**
 * Turns print sheets (src/lib/layout/drawing.ts) into a PDF, one page per book, at true size.
 * Runs on the server only. Fonts come from assets/fonts/cover, bundled with the print route
 * (see outputFileTracingIncludes in next.config.ts).
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { Matrix, SheetDrawing, SheetShape } from "../layout";

const POINTS_PER_MM = 72 / 25.4;
const FONT_DIR = path.join(process.cwd(), "assets", "fonts", "cover");
export const PRINT_FONT_KEYS = ["playfair", "cormorant", "baskerville", "greatvibes", "dancing", "cinzel", "lora", "montserrat", "oswald", "josefin"];

type Doc = InstanceType<typeof PDFDocument>;
/** An image pdfkit has read once, so every page can reuse it (missing from pdfkit's type definitions). */
type OpenedImage = { width: number; height: number };
const openImage = (doc: Doc, data: Buffer) => (doc as unknown as { openImage(src: Buffer): OpenedImage }).openImage(data);

export async function sheetsToPdf(
  sheets: SheetDrawing[],
  image: Buffer,
  fontKey: string,
  info: { title: string },
): Promise<Buffer> {
  if (!PRINT_FONT_KEYS.includes(fontKey)) throw new Error(`Unknown font ${fontKey}`);
  const font = await readFile(path.join(FONT_DIR, `${fontKey}.ttf`));

  const doc = new PDFDocument({ autoFirstPage: false, info: { Title: info.title, Creator: "Flyleaf Frames" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.registerFont("cover", font);
  // The picture is embedded once and reused on every page.
  const picture = openImage(doc, image);

  for (const sheet of sheets) {
    doc.addPage({ size: [sheet.widthMm * POINTS_PER_MM, sheet.heightMm * POINTS_PER_MM], margin: 0 });
    doc.save();
    doc.scale(POINTS_PER_MM); // From here on, everything is in millimetres.
    for (const shape of sheet.shapes) drawShape(doc, shape, picture);
    doc.restore();
  }
  doc.end();
  return done;
}

function applyTransform(doc: Doc, m: Matrix | null) {
  if (m) doc.transform(...m);
}

function drawShape(doc: Doc, shape: SheetShape, picture: OpenedImage) {
  doc.save();
  switch (shape.kind) {
    case "rect":
      doc.rect(shape.x, shape.y, shape.width, shape.height).fill(shape.fill);
      break;
    case "line":
      applyTransform(doc, shape.transform);
      doc.moveTo(shape.x1, shape.y1).lineTo(shape.x2, shape.y2).lineWidth(shape.widthMm).stroke(shape.color);
      break;
    case "image":
      applyTransform(doc, shape.transform);
      if (shape.clip) doc.rect(shape.clip.x, shape.clip.y, shape.clip.width, shape.clip.height).clip();
      doc.image(picture as unknown as Buffer, shape.x, shape.y, { width: shape.width, height: shape.height });
      break;
    case "text": {
      applyTransform(doc, shape.transform);
      if (shape.clip) doc.rect(shape.clip.x, shape.clip.y, shape.clip.width, shape.clip.height).clip();
      const { line } = shape;
      doc.font(shape.font === "cover" ? "cover" : shape.bold ? "Helvetica-Bold" : "Helvetica").fontSize(line.sizeMm);
      const characterSpacing = (shape.letterSpacingEm ?? 0) * line.sizeMm;
      const width = doc.widthOfString(line.text, { characterSpacing });
      const x = line.anchor === "start" ? line.x : line.anchor === "end" ? line.x - width : line.x - width / 2;
      if (line.angle) doc.rotate(line.angle, { origin: [line.x, line.y] });
      doc.fillColor(shape.color, shape.opacity ?? 1);
      // "svg-central" matches the screen's dominant-baseline="central": the line is centred on y.
      doc.text(line.text, x, line.y, { lineBreak: false, baseline: "svg-central", characterSpacing });
      break;
    }
  }
  doc.restore();
}
