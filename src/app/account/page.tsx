import { Suspense } from "react";
import { refresh } from "next/cache";
import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { redirect } from "next/navigation";
import { ORDER_STATUS_LABELS, formatCad, isOrderStatus, orderLabel } from "@/lib/layout";
import { ORDERS_OPEN } from "@/lib/launch";
import { getViewer } from "@/lib/settings/server";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

async function signOut() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

async function deleteDesign(formData: FormData) {
  "use server";
  const id = formData.get("id");
  if (typeof id !== "string") return;
  // Row-level security only lets people delete their own designs.
  const supabase = await createClient();
  await supabase.from("saved_designs").delete().eq("id", id);
  refresh();
}

export default function AccountPage() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-20">
      <h1 className="font-display text-4xl tracking-tight">My account</h1>
      <Suspense fallback={<p className="mt-10 text-ash">Loading…</p>}>
        <AccountDetails />
      </Suspense>
    </main>
  );
}

/** Reads the signed-in user at request time; sends signed-out visitors to the sign-in page. */
async function AccountDetails() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  // Before launch, only admins have an account page; everyone else goes back to the home page.
  if (!ORDERS_OPEN && !(await getViewer())?.isAdmin) redirect("/");

  const verified = Boolean(user.email_confirmed_at);

  return (
    <>
      <dl className="mt-10 divide-y divide-line border border-line bg-coal">
        <div className="flex justify-between gap-4 px-6 py-4">
          <dt className="text-ash">Email</dt>
          <dd className="font-medium">{user.email}</dd>
        </div>
        <div className="flex justify-between gap-4 px-6 py-4">
          <dt className="text-ash">Status</dt>
          <dd className={verified ? "font-medium text-fold" : "font-medium text-red-400"}>
            {verified ? "Verified" : "Not verified yet"}
          </dd>
        </div>
      </dl>

      <MyOrders />
      <SavedDesigns />

      <form action={signOut} className="mt-10">
        <button type="submit" className="border border-bone/25 px-5 py-2 text-sm hover:border-bone/60">
          Sign out
        </button>
      </form>
    </>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-CA", { dateStyle: "medium", timeZone: "America/Toronto" });

/** The customer's saved designs, newest first, each one ready to reopen. */
async function SavedDesigns() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("saved_designs")
    .select("id, name, book_count, product, updated_at")
    .order("updated_at", { ascending: false });

  return (
    <section className="mt-10">
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-display text-2xl">My designs</h2>
        <Link href="/designer" className="text-sm text-brass hover:underline">
          + Start a new design
        </Link>
      </div>
      {error ? (
        <p className="mt-4 text-sm text-ash">Saved designs aren&rsquo;t available yet.</p>
      ) : !data || data.length === 0 ? (
        <p className="mt-4 text-sm text-ash">
          Nothing saved yet. In the designer, click <strong>Save my design</strong> to keep a design here.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-line border border-line bg-coal">
          {data.map((design) => (
            <li key={design.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
              <div className="min-w-0 flex-1">
                <a href={`/designer?design=${design.id}`} className="font-medium hover:text-brass">
                  {design.name}
                </a>
                <p className="text-xs text-ash">
                  {design.book_count} {design.book_count === 1 ? "book" : "books"} ·{" "}
                  {design.product === "spineWrap" ? "Spine wrap" : "Full cover"} · saved {dateFormat.format(new Date(design.updated_at))}
                </p>
              </div>
              <a href={`/designer?design=${design.id}`} className="border border-brass px-3 py-1 text-sm text-brass hover:bg-brass/10">
                Open
              </a>
              <form action={deleteDesign}>
                <input type="hidden" name="id" value={design.id} />
                <ConfirmButton question={`Delete “${design.name}”? This can't be undone.`} className="px-2 py-1 text-sm text-ash hover:text-red-300">
                  Delete
                </ConfirmButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** The customer's orders, newest first. Checkouts left unpaid and expired aren't shown. */
async function MyOrders() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select("id, number, status, book_count, product, total_cents, created_at")
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error || !data || data.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl">My orders</h2>
      <ul className="mt-4 divide-y divide-line border border-line bg-coal">
        {data.map((order) => (
          <li key={order.id}>
            <a href={`/orders/${order.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-4 hover:bg-night/40">
              <span className="font-medium">Order {orderLabel(order.number)}</span>
              <span className="text-xs text-ash">
                {order.book_count} {order.book_count === 1 ? "book" : "books"} · {order.product === "spineWrap" ? "Spine wrap" : "Full cover"} ·{" "}
                {dateFormat.format(new Date(order.created_at))} · {formatCad(order.total_cents)}
              </span>
              <span className="ml-auto text-sm text-brass">{isOrderStatus(order.status) ? ORDER_STATUS_LABELS[order.status].customer : order.status}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
