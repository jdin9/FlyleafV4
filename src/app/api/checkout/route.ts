/**
 * Starts a checkout (SPEC §2.1, §7): checks the design, the price and the agreements, freezes the
 * order (design, settings, price, artwork copy and the proof the customer approved), then sends the
 * customer to Stripe's payment page. The order only counts as paid when Stripe's webhook says so
 * (src/app/api/stripe/webhook).
 */
import type Stripe from "stripe";
import {
  AGREEMENT_WORDING,
  countryName,
  effectiveDpi,
  normalizePlacement,
  orderLabel,
  parsePrintDesign,
  quotePrinted,
  readSavedDesign,
  requiredAgreements,
  computeStack,
  viewArea,
} from "@/lib/layout";
import { ORDER_BUCKET, makeOrderPdf, orderArtworkPath, orderProofPath, removeOrderFiles } from "@/lib/orders/server";
import { ORDERS_OPEN } from "@/lib/launch";
import { getSiteSettings } from "@/lib/settings/server";
import { isStripeConfigured, stripe } from "@/lib/stripe/server";
import { createAdminClient, isSupabaseAdminConfigured } from "@/lib/supabase/admin";
import { createClient, getCurrentUser } from "@/lib/supabase/server";

const problem = (status: number, message: string, extra: Record<string, unknown> = {}) =>
  Response.json({ problem: message, ...extra }, { status });

export async function POST(request: Request) {
  if (!isStripeConfigured || !isSupabaseAdminConfigured) return problem(503, "Checkout isn't switched on yet. Please try again soon.");

  const user = await getCurrentUser();
  if (!user || !user.email) return problem(401, "Please sign in to order.", { signIn: true });
  if (!ORDERS_OPEN) {
    const { data: profile } = await (await createClient()).from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "admin") return problem(403, "Ordering opens soon. Your design is safe: save it and check back!");
  }
  if (!user.email_confirmed_at) return problem(403, "Please confirm your email address before ordering. Check your inbox for the link.");

  let body: { design?: unknown; saved?: unknown; savedDesignId?: unknown; country?: unknown; agreed?: unknown };
  try {
    body = await request.json();
  } catch {
    return problem(400, "Your order couldn't be read. Please try again.");
  }

  const parsed = parsePrintDesign(body.design);
  if (!parsed.ok) return problem(400, parsed.problem);
  const design = parsed.design;
  if (!design.artworkPath.startsWith(`${user.id}/`)) return problem(403, "That artwork isn't yours.");
  const saved = readSavedDesign(body.saved);
  const country = typeof body.country === "string" ? body.country.toUpperCase() : "";

  // The price always comes from the server's own settings, never from the browser.
  const site = await getSiteSettings();
  const quote = quotePrinted(design.books, design.arrangement, site, country);
  if (!quote.ok) return problem(400, quote.problem);

  const stack = computeStack(design.books, site.layout, design.arrangement);
  const placement = normalizePlacement(design.placement, design.image, viewArea(stack, design.product, site.layout), site.layout);
  const needed = requiredAgreements({ lowRes: effectiveDpi(placement) < site.layout.minDpi, inches: saved.unit === "in" });
  const agreed = new Set(Array.isArray(body.agreed) ? body.agreed : []);
  if (!needed.every((kind) => agreed.has(kind))) return problem(400, "Please tick every box before paying.");

  // The customer's original picture, read with their own sign-in (storage rules check it's theirs).
  const supabase = await createClient();
  const { data: picture, error: pictureError } = await supabase.storage.from("artwork").download(design.artworkPath);
  if (pictureError || !picture) return problem(404, "We couldn't find your uploaded picture. Please upload it again.");
  const artwork = Buffer.from(await picture.arrayBuffer());
  const extension = design.artworkPath.toLowerCase().endsWith(".png") ? "png" : "jpg";

  const admin = createAdminClient();
  const orderId = crypto.randomUUID();
  const printDesign = { ...design, artworkPath: orderArtworkPath(orderId, extension) };
  const savedDesignId = typeof body.savedDesignId === "string" && /^[0-9a-f-]{36}$/i.test(body.savedDesignId) ? body.savedDesignId : null;

  const { data: order, error: orderError } = await admin
    .from("orders")
    .insert({
      id: orderId,
      owner: user.id,
      email: user.email,
      product: design.product,
      book_count: design.books.length,
      print_design: printDesign,
      saved_design: saved,
      settings_snapshot: site,
      price: quote.price,
      total_cents: quote.price.totalCents,
      ship_country: country,
      saved_design_id: savedDesignId,
    })
    .select("id, number, print_design, settings_snapshot")
    .single();
  if (orderError || !order) {
    console.error("Order insert failed", orderError);
    return problem(500, "We couldn't start your order. Please try again.");
  }

  let step = "saving a copy of the picture";
  try {
    // Freeze the artwork and the proof the customer is approving.
    const files = admin.storage.from(ORDER_BUCKET);
    const artworkUpload = await files.upload(printDesign.artworkPath, artwork, { contentType: extension === "png" ? "image/png" : "image/jpeg" });
    if (artworkUpload.error) throw artworkUpload.error;
    step = "making the proof";
    const proof = await makeOrderPdf(order, "proof", artwork);
    step = "saving the proof";
    const proofUpload = await files.upload(orderProofPath(orderId), proof, { contentType: "application/pdf" });
    if (proofUpload.error) throw proofUpload.error;

    step = "saving the agreements";
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || null;
    const userAgent = request.headers.get("user-agent")?.slice(0, 400) ?? null;
    const agreements = await admin.from("order_agreements").insert(
      needed.map((kind) => ({ order_id: orderId, owner: user.id, kind, wording: AGREEMENT_WORDING[kind], ip_address: ip, user_agent: userAgent })),
    );
    if (agreements.error) throw agreements.error;

    step = "opening Stripe";
    const origin = new URL(request.url).origin;
    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = quote.price.lines
      .filter((line) => line.label !== "Shipping" && line.cents > 0)
      .map((line) => ({
        quantity: 1,
        price_data: { currency: "cad", unit_amount: line.cents, product_data: { name: line.label === "Base fee" ? "Custom book covers: design and setup" : `Printing: ${line.label}` } },
      }));
    const session = await stripe().checkout.sessions.create(
      {
        mode: "payment",
        // Managed Payments (Stripe as merchant of record) is for digital products and can't collect
        // shipping addresses. Flyleaf sells printed covers it ships itself, so it's off.
        managed_payments: { enabled: false },
        currency: "cad",
        line_items: lineItems,
        shipping_address_collection: { allowed_countries: [country as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry] },
        shipping_options: [
          {
            shipping_rate_data: {
              type: "fixed_amount",
              display_name: `Shipping to ${countryName(country)}`,
              fixed_amount: { amount: quote.shippingCents, currency: "cad" },
            },
          },
        ],
        phone_number_collection: { enabled: true },
        customer_email: user.email,
        client_reference_id: orderId,
        metadata: { order_id: orderId, order_number: String(order.number) },
        payment_intent_data: { description: `Flyleaf Frames order ${orderLabel(order.number)}`, metadata: { order_id: orderId } },
        success_url: `${origin}/orders/${orderId}?paid=1`,
        cancel_url: `${origin}/orders/${orderId}?cancelled=1`,
      },
      { idempotencyKey: `checkout-${orderId}` },
    );
    if (!session.url) throw new Error("Stripe returned no checkout page");

    step = "saving the Stripe link";
    const saveSession = await admin.from("orders").update({ stripe_session_id: session.id }).eq("id", orderId);
    if (saveSession.error) throw saveSession.error;
    return Response.json({ url: session.url, orderId });
  } catch (cause) {
    console.error(`Checkout failed while ${step}`, cause);
    await removeOrderFiles(orderId).catch(() => undefined);
    await admin.from("orders").delete().eq("id", orderId);
    // Admins see what went wrong, to fix setup problems without digging through logs.
    const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
    const detail = cause instanceof Error ? cause.message : typeof cause === "object" && cause && "message" in cause ? String(cause.message) : String(cause);
    const forAdmin = profile?.role === "admin" ? ` (Admin only: failed while ${step}: ${detail})` : "";
    return problem(500, `We couldn't open the payment page. Please try again in a moment.${forAdmin}`);
  }
}
