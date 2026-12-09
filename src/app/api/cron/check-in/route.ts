/**
 * The daily "did it fit?" check-in (SPEC §8). Vercel runs this once a day (vercel.json → crons),
 * signed with CRON_SECRET. It emails every order shipped between 14 and 30 days ago that hasn't had
 * its check-in yet; the email log makes sure nobody gets it twice.
 */
import { sendOrderEmail } from "@/lib/email/send";
import { CHECK_IN_AFTER_DAYS } from "@/lib/email/templates";
import { createAdminClient } from "@/lib/supabase/admin";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Not allowed", { status: 401 });

  const admin = createAdminClient();
  const now = Date.now();
  const { data: orders, error } = await admin
    .from("orders")
    .select("id")
    .eq("status", "shipped")
    .lte("shipped_at", new Date(now - CHECK_IN_AFTER_DAYS * DAY_MS).toISOString())
    .gte("shipped_at", new Date(now - 30 * DAY_MS).toISOString())
    .limit(100);
  if (error) return new Response("Failed", { status: 500 });

  const { data: done } = await admin.from("email_log").select("order_id").eq("kind", "check_in").in("order_id", (orders ?? []).map((order) => order.id));
  const already = new Set((done ?? []).map((row) => row.order_id));
  const due = (orders ?? []).filter((order) => !already.has(order.id));
  for (const order of due) await sendOrderEmail(order.id, "check_in");
  return Response.json({ checked: orders?.length ?? 0, sent: due.length });
}
