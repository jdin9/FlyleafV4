/**
 * An order's files: `?kind=proof` (the proof the customer approved, for them or an admin) or
 * `?kind=print` (the clean print file, admins only, drawn from the order's frozen design).
 */
import { orderLabel } from "@/lib/layout";
import { ORDER_BUCKET, makeOrderPdf, orderProofPath } from "@/lib/orders/server";
import { getViewer } from "@/lib/settings/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const PRINTABLE = ["needs_review", "new", "printing", "packed", "shipped"];

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kind = new URL(request.url).searchParams.get("kind") === "print" ? "print" : "proof";
  const viewer = await getViewer();
  if (!viewer) return new Response("Please sign in.", { status: 401 });
  if (kind === "print" && !viewer.isAdmin) return new Response("Admins only.", { status: 403 });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Not found.", { status: 404 });

  // Row-level security: customers only see their own orders, admins see all.
  const supabase = await createClient();
  const { data: order } = await supabase.from("orders").select("id, number, status, print_design, settings_snapshot").eq("id", id).maybeSingle();
  if (!order) return new Response("Not found.", { status: 404 });

  let pdf: Buffer;
  if (kind === "proof") {
    const { data, error } = await createAdminClient().storage.from(ORDER_BUCKET).download(orderProofPath(order.id));
    if (error || !data) return new Response("The proof isn't available.", { status: 404 });
    pdf = Buffer.from(await data.arrayBuffer());
  } else {
    if (!PRINTABLE.includes(order.status)) return new Response("This order hasn't been paid.", { status: 409 });
    try {
      pdf = await makeOrderPdf(order, "production");
    } catch (cause) {
      console.error("Print file failed", cause);
      return new Response("Something went wrong making the print file.", { status: 500 });
    }
  }

  const name = `flyleaf-order-${orderLabel(order.number).slice(1)}-${kind === "print" ? "print" : "proof"}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
  });
}
