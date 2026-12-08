/**
 * Stripe tells the site about payments here (Stripe → Developers → Webhooks, events
 * checkout.session.completed / async_payment_succeeded / async_payment_failed / expired).
 * Every message is checked against STRIPE_WEBHOOK_SECRET, so nobody else can mark an order paid.
 * Stripe may send the same event twice or out of order; each change only applies from the right step.
 */
import type Stripe from "stripe";
import { recordCheckout, setStatus } from "@/lib/orders/payments";
import { removeOrderFiles } from "@/lib/orders/server";
import { stripe } from "@/lib/stripe/server";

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
