"use server";

import { refresh } from "next/cache";
import { sendOrderEmail } from "@/lib/email/send";
import { NEXT_STATUS, isDeclineReason, isOrderStatus } from "@/lib/layout";
import { getViewer } from "@/lib/settings/server";
import { stripe } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Moves an order to its next step (SPEC §3.3, §9). "declined" needs a reason (and a message for
 * "other"), and refunds the customer in full through
 * Stripe. "shipped" needs a tracking number.
 */
export async function moveOrder(formData: FormData) {
  const viewer = await getViewer();
  if (!viewer?.isAdmin) return;
  const id = formData.get("id");
  const to = formData.get("to");
  const tracking = String(formData.get("tracking") ?? "").trim().slice(0, 100);
  const note = String(formData.get("note") ?? "").trim().slice(0, 1000);
  if (typeof id !== "string" || !isOrderStatus(to)) return;

  const admin = createAdminClient();
  const { data: order } = await admin.from("orders").select("id, number, status, stripe_payment_intent").eq("id", id).maybeSingle();
  if (!order || !isOrderStatus(order.status) || !NEXT_STATUS[order.status]?.includes(to)) return;
  if (to === "shipped" && !tracking) return;
  const reason = formData.get("reason");
  const message = String(formData.get("message") ?? "").trim().slice(0, 1000);
  if (to === "declined" && (!isDeclineReason(reason) || (reason === "other" && !message))) return;

  const change: Record<string, unknown> = { status: to };
  if (order.status === "needs_review") change.reviewed_at = new Date().toISOString();
  if (to === "shipped") Object.assign(change, { tracking_number: tracking, shipped_at: new Date().toISOString() });
  if (note) change.admin_note = note;
  if (to === "declined") Object.assign(change, { decline_reason: reason, decline_message: message || null });

  if (to === "declined" && order.stripe_payment_intent) {
    await stripe().refunds.create(
      { payment_intent: order.stripe_payment_intent, reason: "requested_by_customer", metadata: { order_id: order.id } },
      { idempotencyKey: `refund-${order.id}` },
    );
  }

  const { data: moved } = await admin.from("orders").update(change).eq("id", id).eq("status", order.status).select("id");
  if (moved && moved.length > 0 && (to === "printing" || to === "shipped" || to === "declined")) await sendOrderEmail(id, to);
  refresh();
}
