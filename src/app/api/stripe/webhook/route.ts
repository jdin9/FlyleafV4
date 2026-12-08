/**
 * Stripe tells the site about payments here (Stripe → Developers → Webhooks, events
 * checkout.session.completed / async_payment_succeeded / async_payment_failed / expired).
 * Every message is checked against STRIPE_WEBHOOK_SECRET, so nobody else can mark an order paid.
 * Stripe may send the same event twice or out of order; each change only applies from the right step.
 */
import type Stripe from "stripe";
import { removeOrderFiles } from "@/lib/orders/server";
import { stripe } from "@/lib/stripe/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("Webhook not configured", { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed":
        await recordCheckout(event.data.object);
        break;
      case "checkout.session.async_payment_succeeded":
        await recordCheckout(event.data.object);
        break;
      case "checkout.session.async_payment_failed":
        await setStatus(event.data.object, ["awaiting_payment"], { status: "payment_failed" });
        break;
      case "checkout.session.expired": {
        const orderId = await setStatus(event.data.object, ["awaiting_payment"], { status: "cancelled" });
        if (orderId) await removeOrderFiles(orderId);
        break;
      }
    }
  } catch (cause) {
    // A 500 makes Stripe try again later.
    console.error(`Webhook ${event.type} failed`, cause);
    return new Response("Failed", { status: 500 });
  }
  return Response.json({ received: true });
}

const orderIdOf = (session: Stripe.Checkout.Session) => session.metadata?.order_id ?? session.client_reference_id ?? null;

/** Changes an order's status only if it's still at one of the `from` steps. Returns the order id if it changed. */
async function setStatus(session: Stripe.Checkout.Session, from: string[], change: Record<string, unknown>): Promise<string | null> {
  const orderId = orderIdOf(session);
  if (!orderId) return null;
  const { data, error } = await createAdminClient().from("orders").update(change).eq("id", orderId).in("status", from).select("id");
  if (error) throw error;
  return data && data.length > 0 ? orderId : null;
}

/** Saves the shipping details, and marks the order paid once the money is in. */
async function recordCheckout(session: Stripe.Checkout.Session) {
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
  await setStatus(session, ["awaiting_payment", "payment_failed", "cancelled"], {
    ...details,
    status: "needs_review",
    paid_at: new Date().toISOString(),
    ...(amountMatches ? {} : { admin_note: `Stripe charged ${session.amount_total} ${session.currency}, expected ${order.total_cents} ${order.currency}. Check before printing.` }),
  });
}
