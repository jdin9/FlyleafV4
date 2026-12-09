import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ConfirmButton } from "@/components/ConfirmButton";
import { DECLINE_REASONS, NEXT_STATUS, ORDER_STATUS_LABELS, isDeclineReason, countryName, findProtectedNames, readSavedDesign, formatCad, isOrderStatus, orderLabel, type OrderStatus } from "@/lib/layout";
import { getSiteSettings, getViewer } from "@/lib/settings/server";
import { createClient } from "@/lib/supabase/server";
import { AdminNav } from "../AdminNav";
import { moveOrder } from "./actions";

export const metadata: Metadata = { title: "Orders — Flyleaf Frames admin" };

const TABS: { key: string; label: string; statuses: OrderStatus[] }[] = [
  { key: "review", label: "Needs review", statuses: ["needs_review"] },
  { key: "production", label: "To print & ship", statuses: ["new", "printing", "packed"] },
  { key: "shipped", label: "Shipped", statuses: ["shipped"] },
  { key: "other", label: "Declined & unpaid", statuses: ["declined", "payment_failed", "awaiting_payment", "cancelled"] },
];

const ACTION_LABELS: Partial<Record<OrderStatus, string>> = {
  new: "Approve for printing",
  printing: "Mark printing",
  packed: "Mark packed",
  shipped: "Mark shipped",
  declined: "Can't print this · refund",
};

const EMAIL_LABELS: Record<string, string> = { confirmation: "Confirmation", printing: "Printing", shipped: "Shipped", declined: "Refund", check_in: "Did it fit?" };
const EMAIL_STATUS: Record<string, string> = { sent: "sent ✓", sending: "sending…", failed: "failed ✗", skipped: "not sent (email not set up yet)" };

type Props = { searchParams: Promise<{ tab?: string }> };

export default function AdminOrdersPage(props: Props) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
      <p className="text-xs uppercase tracking-[0.25em] text-brass">Admin</p>
      <h1 className="mt-2 font-display text-3xl tracking-tight">Orders</h1>
      <AdminNav current="orders" />
      <Suspense fallback={<p className="mt-10 text-ash">Loading…</p>}>
        <Orders {...props} />
      </Suspense>
    </main>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Toronto" });

async function Orders({ searchParams }: Props) {
  const viewer = await getViewer();
  if (!viewer) redirect("/sign-in");
  if (!viewer.isAdmin) return <p className="mt-10 text-sm text-ash">This page is for Flyleaf Frames admins only.</p>;

  const { tab: tabKey } = await searchParams;
  const tab = TABS.find((t) => t.key === tabKey) ?? TABS[0];
  const supabase = await createClient();
  const [{ data: orders, error }, { data: counts }] = await Promise.all([
    supabase
      .from("orders")
      .select("id, number, status, email, product, book_count, total_cents, ship_country, shipping_name, shipping_phone, shipping_address, tracking_number, saved_design, admin_note, decline_reason, decline_message, created_at, paid_at")
      .in("status", tab.statuses)
      .order("created_at", { ascending: tab.key !== "shipped" && tab.key !== "other" })
      .limit(100),
    supabase.from("orders").select("status").in("status", ["needs_review", "new", "printing", "packed"]),
  ]);
  const { data: emails } =
    orders && orders.length > 0
      ? await supabase.from("email_log").select("order_id, kind, status, created_at").in("order_id", orders.map((order) => order.id)).order("id")
      : { data: [] };
  const { protectedNames } = await getSiteSettings();
  const mentions = (raw: unknown) => {
    const saved = readSavedDesign(raw);
    return findProtectedNames([saved.title.text, ...saved.books.map((book) => book.customText)], protectedNames);
  };
  const countFor = (statuses: OrderStatus[]) => (counts ?? []).filter((row) => statuses.includes(row.status as OrderStatus)).length;

  return (
    <>
      <div className="mt-8 flex flex-wrap gap-2">
        {TABS.map((t) => {
          const count = t.key === "review" || t.key === "production" ? countFor(t.statuses) : 0;
          return (
            <Link
              key={t.key}
              href={`/admin/orders?tab=${t.key}`}
              className={`border px-3 py-1.5 text-sm ${t.key === tab.key ? "border-brass text-brass" : "border-line text-ash hover:text-bone"}`}
            >
              {t.label}
              {count > 0 ? <span className="ml-2 bg-brass px-1.5 text-xs text-night">{count}</span> : null}
            </Link>
          );
        })}
      </div>

      {error ? (
        <p className="mt-8 text-sm text-red-300">Orders aren&rsquo;t available yet. Has the Milestone 5 database update (0004_orders.sql) been run?</p>
      ) : !orders || orders.length === 0 ? (
        <p className="mt-8 text-sm text-ash">Nothing here right now.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-4">
          {orders.map((order) => {
            const status = isOrderStatus(order.status) ? order.status : "awaiting_payment";
            const address = order.shipping_address as { line1?: string; line2?: string; city?: string; state?: string; postal_code?: string } | null;
            const paid = order.paid_at !== null;
            return (
              <li key={order.id} className="border border-line bg-coal p-5">
                <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <h2 className="font-display text-xl">
                    <a href={`/orders/${order.id}`} className="hover:text-brass" title="Open the order page (also re-checks payment with Stripe)">
                      Order {orderLabel(order.number)}
                    </a>
                  </h2>
                  <span className="text-sm text-brass">{ORDER_STATUS_LABELS[status].admin}</span>
                  <span className="ml-auto text-sm">{formatCad(order.total_cents)}</span>
                </div>
                <p className="mt-1 text-xs text-ash">
                  {dateFormat.format(new Date(order.created_at))} · {order.book_count} {order.book_count === 1 ? "book" : "books"} ·{" "}
                  {order.product === "spineWrap" ? "Spine wrap" : "Full cover"} · {order.email}
                </p>
                {address ? (
                  <p className="mt-2 text-sm">
                    {[order.shipping_name, address.line1, address.line2, [address.city, address.state, address.postal_code].filter(Boolean).join(" "), countryName(order.ship_country)]
                      .filter(Boolean)
                      .join(", ")}
                    {order.shipping_phone ? <span className="text-ash"> · {order.shipping_phone}</span> : null}
                  </p>
                ) : (
                  <p className="mt-2 text-sm text-ash">Ships to {countryName(order.ship_country)}</p>
                )}
                {order.tracking_number ? <p className="mt-1 text-sm">Tracking: {order.tracking_number}</p> : null}
                {(emails ?? []).some((email) => email.order_id === order.id) ? (
                  <p className="mt-2 text-xs text-ash">
                    Emails:{" "}
                    {(emails ?? [])
                      .filter((email) => email.order_id === order.id)
                      .map((email) => `${EMAIL_LABELS[email.kind] ?? email.kind} ${EMAIL_STATUS[email.status] ?? email.status}`)
                      .join(" · ")}
                  </p>
                ) : null}
                {mentions(order.saved_design).length > 0 ? (
                  <p className="mt-2 text-sm text-brass">⚠ Mentions a protected name: {mentions(order.saved_design).join(", ")}</p>
                ) : null}
                {order.decline_reason ? (
                  <p className="mt-2 text-sm text-red-300">
                    Declined: {isDeclineReason(order.decline_reason) ? DECLINE_REASONS[order.decline_reason].label : order.decline_reason}
                    {order.decline_message ? <span className="text-ash"> · “{order.decline_message}”</span> : null}
                  </p>
                ) : null}
                {order.admin_note ? <p className="mt-2 border-l-2 border-brass pl-2 text-xs text-ash">{order.admin_note}</p> : null}

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <a href={`/api/orders/${order.id}/file?kind=proof`} className="border border-line px-3 py-1.5 text-sm hover:border-bone/50">
                    Proof (what they approved)
                  </a>
                  {paid ? (
                    <a href={`/api/orders/${order.id}/file?kind=print`} className="border border-line px-3 py-1.5 text-sm hover:border-bone/50">
                      Print file
                    </a>
                  ) : null}
                  {(NEXT_STATUS[status] ?? []).map((to) =>
                    to === "shipped" ? (
                      <form key={to} action={moveOrder} className="flex gap-2">
                        <input type="hidden" name="id" value={order.id} />
                        <input type="hidden" name="to" value={to} />
                        <input name="tracking" required placeholder="Tracking number" aria-label="Tracking number" className="border border-line bg-night px-2 py-1 text-sm" />
                        <button type="submit" className="bg-brass px-3 py-1.5 text-sm text-night hover:bg-brass/85">
                          {ACTION_LABELS[to]}
                        </button>
                      </form>
                    ) : to === "declined" ? (
                      <details key={to} className="w-full">
                        <summary className="inline-block cursor-pointer border border-red-300/50 px-3 py-1.5 text-sm text-red-300 hover:bg-red-300/10">
                          {ACTION_LABELS[to]}…
                        </summary>
                        <form action={moveOrder} className="mt-3 flex flex-col gap-2 border border-line bg-night/50 p-3">
                          <input type="hidden" name="id" value={order.id} />
                          <input type="hidden" name="to" value={to} />
                          <label className="flex flex-col gap-1 text-sm">
                            <span className="text-ash">Reason (the customer sees this in the refund email)</span>
                            <select name="reason" required defaultValue="" className="border border-line bg-night px-2 py-1.5">
                              <option value="" disabled>
                                Choose a reason…
                              </option>
                              {Object.entries(DECLINE_REASONS).map(([key, reason]) => (
                                <option key={key} value={key}>
                                  {reason.label}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="flex flex-col gap-1 text-sm">
                            <span className="text-ash">Message to the customer (optional; needed for &ldquo;Other&rdquo;)</span>
                            <textarea name="message" rows={3} maxLength={1000} className="border border-line bg-night px-2 py-1.5" />
                          </label>
                          <ConfirmButton
                            question={`Refund order ${orderLabel(order.number)} in full (${formatCad(order.total_cents)}) and email the customer? This can't be undone.`}
                            className="self-start bg-red-300/90 px-3 py-1.5 text-sm text-night hover:bg-red-300"
                          >
                            Refund and email the customer
                          </ConfirmButton>
                        </form>
                      </details>
                    ) : (
                      <form key={to} action={moveOrder}>
                        <input type="hidden" name="id" value={order.id} />
                        <input type="hidden" name="to" value={to} />
                        <button type="submit" className="bg-brass px-3 py-1.5 text-sm text-night hover:bg-brass/85">
                          {ACTION_LABELS[to]}
                        </button>
                      </form>
                    ),
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
