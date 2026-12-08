/**
 * Order files on the server: each order keeps its own copy of the artwork and the proof the
 * customer approved, in the private "orders" bucket (supabase/migrations/0004), in a folder named
 * after the order.
 */
import { normalizeSiteSettings, orderLabel, parsePrintDesign, printSheets } from "@/lib/layout";
import { sheetsToPdf } from "@/lib/print/pdf";
import { createAdminClient } from "@/lib/supabase/admin";

export const ORDER_BUCKET = "orders";

export const orderArtworkPath = (orderId: string, extension: string) => `${orderId}/artwork.${extension}`;
export const orderProofPath = (orderId: string) => `${orderId}/proof.pdf`;

export type OrderForPrint = { id: string; number: number; print_design: unknown; settings_snapshot: unknown };

/**
 * Draws an order's sheets from its frozen design and the settings in force when it was placed:
 * "proof" is marked SAMPLE, "production" is the clean print file.
 */
export async function makeOrderPdf(order: OrderForPrint, mode: "proof" | "production", artwork?: Buffer): Promise<Buffer> {
  const parsed = parsePrintDesign(order.print_design);
  if (!parsed.ok) throw new Error(`Order ${order.number}: ${parsed.problem}`);
  const sheets = printSheets(parsed.design, normalizeSiteSettings(order.settings_snapshot), {
    watermark: mode === "proof",
    label: (index, count) => `Order ${orderLabel(order.number)} · Book ${index + 1} of ${count}${mode === "proof" ? " · Proof" : ""}`,
  });
  if (!sheets.ok) throw new Error(`Order ${order.number}: ${sheets.problem}`);

  let image = artwork;
  if (!image) {
    const { data, error } = await createAdminClient().storage.from(ORDER_BUCKET).download(parsed.design.artworkPath);
    if (error || !data) throw new Error(`Order ${order.number}: artwork missing`);
    image = Buffer.from(await data.arrayBuffer());
  }
  return sheetsToPdf(sheets.sheets, image, parsed.design.fontKey, {
    title: `Flyleaf order ${orderLabel(order.number)} ${mode === "proof" ? "proof" : "print file"}`,
  });
}

/** Removes an order's files (for checkouts that were never paid). */
export async function removeOrderFiles(orderId: string) {
  const storage = createAdminClient().storage.from(ORDER_BUCKET);
  const { data } = await storage.list(orderId);
  if (data && data.length > 0) await storage.remove(data.map((file) => `${orderId}/${file.name}`));
}
