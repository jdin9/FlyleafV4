/**
 * Recording what Stripe says about a checkout on the order. Used by the webhook, and by the order
 * page as a back-up check when the customer returns from paying (in case the webhook is slow).
 * Each change only applies from the right step, so running it twice does no harm.
 */
import type Stripe from "stripe";
import { sendOrderEmail } from "@/lib/email/send";
import { createAdminClient } from "@/lib/supabase/admin";

const orderIdOf = (session: Stripe.Checkout.Session) => session.metadata?.order_id ?? session.client_reference_id ?? null;

/** Changes an order's status only if it's still at one of the `from` steps. Returns the order id if it changed. */
export async function setStatus(session: Stripe.Checkout.Session, from: string[], change: Record<string, unknown>): Promise<string | null> {
  const orderId = orderIdOf(session);
  if (!orderId) return null;
  const { data, error } = await createAdminClient().from("orders").update(change).eq("id", orderId).in("status", from).select("id");
  if (error) throw error;
  return data && data.length > 0 ? orderId : null;
}

/** Saves the shipping details, and marks the order paid once the money is in. */
export async function recordCheckout(session: Stripe.Checkout.Session) {
  const orderId = orderIdOf(session);
  if (!orderId) return;
  const admin = createAdminClient();
  const { data: order, error } = await admin.from("orders").select("id, total_cents, currency").eq("id", orderId).maybeSingle();
  if (error) throw error;
  if (!order) {
    console.warn("Webhook for an unknown order", orderId);
    return;
  }

  const shipping = session.collected_information?.shipping_details ?? null;
  const details = {
    shipping_name: shipping?.name ?? session.customer_details?.name ?? null,
    shipping_phone: session.customer_details?.phone ?? null,
    shipping_address: shipping?.address ?? null,
    stripe_payment_intent: typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null),
  };

  if (session.payment_status !== "paid") {
    // A delayed payment method: keep the details, wait for async_payment_succeeded.
    await setStatus(session, ["awaiting_payment"], details);
    return;
  }

  const amountMatches = session.amount_total === order.total_cents && session.currency === order.currency;
  const paid = await setStatus(session, ["awaiting_payment", "payment_failed", "cancelled"], {
    ...details,
    status: "needs_review",
    paid_at: new Date().toISOString(),
    ...(amountMatches ? {} : { admin_note: `Stripe charged ${session.amount_total} ${session.currency}, expected ${order.total_cents} ${order.currency}. Check before printing.` }),
  });
  // Only the call that actually marked it paid sends the confirmation.
  if (paid) await sendOrderEmail(paid, "confirmation");
}

/** Asks Stripe directly how a checkout went and records it. */
export async function syncCheckout(sessionId: string, client: Stripe) {
  const session = await client.checkout.sessions.retrieve(sessionId);
  if (session.status === "complete") await recordCheckout(session);
  return session;
}
