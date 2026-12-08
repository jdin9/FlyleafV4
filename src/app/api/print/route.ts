/**
 * Makes the print PDF for a design: one page per book, at true size.
 *
 *  - "proof": anyone signed in, for their own uploaded artwork. Marked SAMPLE.
 *  - "production": admins only. Clean, ready for the print shop.
 */
import { parsePrintDesign, printSheets } from "@/lib/layout";
import { sheetsToPdf } from "@/lib/print/pdf";
import { getSiteSettings, getViewer } from "@/lib/settings/server";
import { createClient } from "@/lib/supabase/server";

const problem = (status: number, message: string) => Response.json({ problem: message }, { status });

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return problem(401, "Please sign in to download a print file.");

  let body: { design?: unknown; mode?: unknown };
  try {
    body = await request.json();
  } catch {
    return problem(400, "The design couldn't be read.");
  }
  const mode = body.mode === "production" ? "production" : "proof";
  if (mode === "production" && !viewer.isAdmin) return problem(403, "Only admins can download production files.");

  const parsed = parsePrintDesign(body.design);
  if (!parsed.ok) return problem(400, parsed.problem);
  const { design } = parsed;
  if (!viewer.isAdmin && !design.artworkPath.startsWith(`${viewer.userId}/`)) return problem(403, "That artwork isn't yours.");

  const sheets = printSheets(design, await getSiteSettings(), {
    watermark: mode === "proof",
    label: (index, count) => `${mode === "proof" ? "Proof" : "Order #——"} · Book ${index + 1} of ${count}`,
  });
  if (!sheets.ok) return problem(400, sheets.problem);

  // Storage rules (migration 0002) only let people read their own files, and admins read all.
  const supabase = await createClient();
  const { data: file, error } = await supabase.storage.from("artwork").download(design.artworkPath);
  if (error || !file) return problem(404, "We couldn't find your uploaded artwork. Please upload it again.");

  let pdf: Buffer;
  try {
    pdf = await sheetsToPdf(sheets.sheets, Buffer.from(await file.arrayBuffer()), design.fontKey, {
      title: `Flyleaf ${mode === "proof" ? "proof" : "print file"}`,
    });
  } catch (cause) {
    console.error("Print PDF failed", cause);
    return problem(500, "Something went wrong making the PDF. Please try again.");
  }

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="flyleaf-${mode}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
