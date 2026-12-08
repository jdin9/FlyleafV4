/**
 * The Stripe connection, for server code only. The secret key lives in Vercel → Settings →
 * Environment Variables as STRIPE_SECRET_KEY (never in the code). The webhook's signing secret is
 * STRIPE_WEBHOOK_SECRET.
 */
import Stripe from "stripe";

export const isStripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);

let client: Stripe | null = null;

/** The shared Stripe client. Created on first use so builds work without the key. */
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  client ??= new Stripe(key, { appInfo: { name: "Flyleaf Frames" } });
  return client;
}
