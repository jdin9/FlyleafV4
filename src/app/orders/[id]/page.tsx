import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { DECLINE_REASONS, ORDER_STATUS_LABELS, isDeclineReason, countryName, formatCad, isOrderStatus, orderLabel, type PriceBreakdown } from "@/lib/layout";
import { syncCheckout } from "@/lib/orders/payments";
import { isStripeConfigured, stripe } from "@/lib/stripe/server";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { RefreshWhilePending } from "./RefreshWhilePending";

export const metadata: Metadata = { title: "Your order — Flyleaf Frames" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ paid?: string; cancelled?: string }> };

export default function OrderPage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-16">
      <Suspense fallback={<p className="text-ash">Loading your order…</p>}>
        <OrderDetails {...props} />
      </Suspense>
    </main>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" });

async function OrderDetails({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  // Row-level security: only the customer who placed it (or an admin) can read an order.
  const supabase = await createClient();
  const { data: order } = await supabase
    .from("orders")
    .select("id, number, status, product, book_count, price, total_cents, ship_country, shipping_name, shipping_address, tracking_number, decline_reason, decline_message, stripe_session_id, saved_design_id, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!order) notFound();
  const { data: agreements } = await supabase.from("order_agreements").select("kind, wording, agreed_at").eq("order_id", id).order("id");


  // Still unpaid here: ask Stripe directly (in case its message to the webhook is late or failed),
  // and offer the same payment page again while it's open (it lasts 24 hours).
  let payAgainUrl: string | null = null;
  if (order.status === "awaiting_payment" && order.stripe_session_id && isStripeConfigured) {
    try {
      const session = await syncCheckout(order.stripe_session_id, stripe());
      if (session.status === "complete") {
        const { data: fresh } = await supabase.from("orders").select("status").eq("id", id).maybeSingle();
        if (fresh?.status) order.status = fresh.status;
      } else if (session.status === "open") payAgainUrl = session.url;
    } catch (cause) {
      console.error("Checking payment with Stripe failed", cause);
    }
  }
  const status = isOrderStatus(order.status) ? order.status : "awaiting_payment";
  const price = order.price as PriceBreakdown;
  const unpaid = status === "awaiting_payment";
  const address = order.shipping_address as { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string } | null;

  return (
    <>
      <p className="text-xs uppercase tracking-[0.25em] text-brass">Order {orderLabel(order.number)}</p>
      {unpaid && query.paid && !payAgainUrl ? (
        <>
          <RefreshWhilePending />
          <h1 className="mt-2 font-display text-4xl tracking-tight">Thank you!</h1>
          <p className="mt-3 text-ash">We&rsquo;re confirming your payment with Stripe. This page updates by itself in a few seconds.</p>
        </>
      ) : unpaid ? (
        <>
          <h1 className="mt-2 font-display text-4xl tracking-tight">Not paid yet</h1>
          <p className="mt-3 text-ash">{query.cancelled ? "You left the payment page before paying. " : ""}Nothing has been charged.</p>
          {payAgainUrl ? (
            <a href={payAgainUrl} className="mt-5 inline-block bg-brass px-5 py-2.5 text-night hover:bg-brass/85">
              Finish paying · {formatCad(order.total_cents)}
            </a>
          ) : null}
        </>
      ) : (
        <>
          <h1 className="mt-2 font-display text-4xl tracking-tight">{status === "needs_review" ? "Thank you for your order!" : ORDER_STATUS_LABELS[status].customer}</h1>
          {status === "needs_review" ? (
            <p className="mt-3 text-ash">Your payment is in. We check every design before printing and will let you know when it&rsquo;s on its way.</p>
          ) : null}
        </>
      )}

      <dl className="mt-8 divide-y divide-line border border-line bg-coal text-sm">
        <Row label="Status" value={ORDER_STATUS_LABELS[status].customer} />
        <Row label="Placed" value={dateFormat.format(new Date(order.created_at))} />
        <Row label="What" value={`${order.book_count} ${order.book_count === 1 ? "book" : "books"} · ${order.product === "spineWrap" ? "Spine wrap" : "Full cover"} · printed and shipped`} />
        <Row
          label="Ship to"
          value={
            address
              ? [order.shipping_name, address.line1, address.line2, [address.city, address.state, address.postal_code].filter(Boolean).join(" "), countryName(order.ship_country)]
                  .filter(Boolean)
                  .join(", ")
              : countryName(order.ship_country)
          }
        />
        {order.tracking_number ? <Row label="Tracking" value={order.tracking_number} /> : null}
        {order.decline_reason ? (
          <Row
            label="Why we couldn't print it"
            value={[isDeclineReason(order.decline_reason) ? DECLINE_REASONS[order.decline_reason].label : null, order.decline_message].filter(Boolean).join(". ")}
          />
        ) : null}
      </dl>

      <h2 className="mt-8 font-display text-xl">Price</h2>
      <dl className="mt-3 flex flex-col gap-1 text-sm">
        {price.lines.map((line) => (
          <div key={line.label} className="flex justify-between text-ash">
            <dt>{line.label}</dt>
            <dd>{formatCad(line.cents)}</dd>
          </div>
        ))}
        <div className="mt-1 flex justify-between border-t border-line pt-1 font-medium">
          <dt>Total (CAD)</dt>
          <dd>{formatCad(order.total_cents)}</dd>
        </div>
      </dl>

      <div className="mt-8 flex flex-wrap gap-3">
        <a href={`/api/orders/${order.id}/file?kind=proof`} className="border border-brass px-4 py-2 text-sm text-brass hover:bg-brass/10">
          Download your approved proof (PDF)
        </a>
        <Link href="/account" className="border border-line px-4 py-2 text-sm text-ash hover:text-bone">
          My account
        </Link>
      </div>

      {agreements && agreements.length > 0 ? (
        <section className="mt-10">
          <h2 className="font-display text-xl">What you agreed to</h2>
          <ul className="mt-3 flex flex-col gap-2 text-xs text-ash">
            {agreements.map((agreement) => (
              <li key={agreement.kind}>
                ✓ {agreement.wording} <span className="text-ash/70">({dateFormat.format(new Date(agreement.agreed_at))})</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-6 px-5 py-3">
      <dt className="text-ash">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
