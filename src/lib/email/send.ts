/**
 * Sending order emails through Resend (resend.com). The key lives in Vercel as RESEND_API_KEY.
 * Every email is logged on the order in `email_log` (migration 0005), and each kind is sent at most
 * once per order. Sending never throws: a failed email is logged, and the order carries on.
 */
import { readSavedDesign, type PriceBreakdown } from "@/lib/layout";
import { ORDER_BUCKET, orderProofPath } from "@/lib/orders/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { EMAIL_FROM, EMAIL_REPLY_TO, orderEmail, type OrderEmailKind } from "./templates";

export const isEmailConfigured = Boolean(process.env.RESEND_API_KEY);

export async function sendOrderEmail(orderId: string, kind: OrderEmailKind): Promise<void> {
  try {
    await send(orderId, kind);
  } catch (cause) {
    console.error(`Order email ${kind} for ${orderId} failed`, cause);
  }
}

async function send(orderId: string, kind: OrderEmailKind) {
  const admin = createAdminClient();
  const { data: order, error } = await admin
    .from("orders")
    .select("id, number, email, shipping_name, product, saved_design, price, total_cents, ship_country, tracking_number, decline_reason, decline_message")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !order) throw error ?? new Error("order not found");

  const { data: agreements } = await admin.from("order_agreements").select("kind, wording").eq("order_id", orderId).order("id");
  const saved = readSavedDesign(order.saved_design);
  const content = orderEmail(kind, {
    id: order.id,
    number: order.number,
    name: order.shipping_name,
    product: order.product,
    books: saved.books,
    unit: saved.unit,
    price: order.price as PriceBreakdown,
    totalCents: order.total_cents,
    shipCountry: order.ship_country,
    agreements: agreements ?? [],
    trackingNumber: order.tracking_number,
    declineReason: order.decline_reason,
    declineMessage: order.decline_message,
  });

  // Claim this email first: the unique (order, kind) row means it can only ever be sent once.
  const claim = await admin
    .from("email_log")
    .insert({ order_id: orderId, kind, recipient: order.email, subject: content.subject, status: isEmailConfigured ? "sending" : "skipped" })
    .select("id")
    .single();
  if (claim.error || !claim.data) {
    // 23505: this email was already sent (or is being sent). Anything else is worth knowing about.
    if (claim.error?.code !== "23505") console.error(`Order email ${kind}: couldn't log it`, claim.error);
    return;
  }
  if (!isEmailConfigured) return; // logged as skipped until Resend is connected
  const logId = claim.data.id;

  const attachments: { filename: string; content: string }[] = [];
  if (kind === "confirmation") {
    const { data: proof } = await admin.storage.from(ORDER_BUCKET).download(orderProofPath(orderId));
    if (proof) attachments.push({ filename: `flyleaf-order-${order.number}-proof.pdf`, content: Buffer.from(await proof.arrayBuffer()).toString("base64") });
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": `order-${orderId}-${kind}`,
    },
    body: JSON.stringify({
      from: EMAIL_FROM,
      to: [order.email],
      reply_to: EMAIL_REPLY_TO,
      subject: content.subject,
      html: content.html,
      text: content.text,
      attachments,
    }),
  });
  const body = await response.json().catch(() => null);
  await admin
    .from("email_log")
    .update(
      response.ok
        ? { status: "sent", provider_id: body?.id ?? null, sent_at: new Date().toISOString() }
        : { status: "failed", error: String(body?.message ?? response.status).slice(0, 500) },
    )
    .eq("id", logId);
}
