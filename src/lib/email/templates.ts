/**
 * The words of each order email (SPEC §8). Pure: give it the order's details, get back the subject,
 * an HTML version and a plain-text version.
 */
import { DECLINE_REASONS, formatCad, formatLength, orderLabel, type PriceBreakdown, type SavedBook, type Unit, isDeclineReason } from "../layout";

export const SITE_URL = "https://www.flyleafframes.com";
export const EMAIL_FROM = "Flyleaf Frames <orders@flyleafframes.com>";
/** Customer replies go to the owner's inbox. */
export const EMAIL_REPLY_TO = "ffandfproducts@gmail.com";

export type OrderEmailKind = "confirmation" | "printing" | "shipped" | "declined" | "check_in";

/** How long after shipping the "did it fit?" email goes out. */
export const CHECK_IN_AFTER_DAYS = 14;

export type OrderEmailData = {
  id: string;
  number: number;
  name: string | null;
  product: "fullCover" | "spineWrap";
  books: SavedBook[];
  unit: Unit;
  price: PriceBreakdown;
  totalCents: number;
  shipCountry: string;
  agreements: { kind: string; wording: string }[];
  trackingNumber: string | null;
  declineReason?: string | null;
  declineMessage?: string | null;
};

export type EmailContent = { subject: string; html: string; text: string };

const escape = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** One email's parts: paragraphs and optional tables, as both HTML and text. */
type Block = { p: string } | { rows: [string, string][]; heading?: string } | { list: string[]; heading?: string } | { button: { label: string; href: string } };

function render(subject: string, blocks: Block[]): EmailContent {
  const html: string[] = [];
  const text: string[] = [];
  for (const block of blocks) {
    if ("p" in block) {
      html.push(`<p style="margin:0 0 16px">${escape(block.p)}</p>`);
      text.push(block.p, "");
    } else if ("rows" in block) {
      if (block.heading) {
        html.push(`<h2 style="font-size:16px;margin:24px 0 8px">${escape(block.heading)}</h2>`);
        text.push(block.heading.toUpperCase());
      }
      html.push(
        `<table style="border-collapse:collapse;width:100%;margin:0 0 16px">${block.rows
          .map(
            ([left, right], index) =>
              `<tr><td style="padding:4px 0;${index === block.rows.length - 1 && block.heading === "Price" ? "font-weight:bold;border-top:1px solid #ddd" : "color:#555"}">${escape(left)}</td><td style="padding:4px 0;text-align:right">${escape(right)}</td></tr>`,
          )
          .join("")}</table>`,
      );
      text.push(...block.rows.map(([left, right]) => `${left}: ${right}`), "");
    } else if ("list" in block) {
      if (block.heading) {
        html.push(`<h2 style="font-size:16px;margin:24px 0 8px">${escape(block.heading)}</h2>`);
        text.push(block.heading.toUpperCase());
      }
      html.push(`<ul style="margin:0 0 16px;padding-left:20px;color:#555">${block.list.map((item) => `<li style="margin:0 0 6px">${escape(item)}</li>`).join("")}</ul>`);
      text.push(...block.list.map((item) => `- ${item}`), "");
    } else {
      html.push(
        `<p style="margin:8px 0 24px"><a href="${escape(block.button.href)}" style="background:#b8975e;color:#1a1014;padding:12px 20px;text-decoration:none;display:inline-block">${escape(block.button.label)}</a></p>`,
      );
      text.push(`${block.button.label}: ${block.button.href}`, "");
    }
  }
  const footer = "Questions? Just reply to this email.";
  return {
    subject,
    html: `<!doctype html><html><body style="margin:0;background:#f6f2ee"><div style="max-width:560px;margin:0 auto;padding:32px 24px;font-family:Georgia,serif;color:#1a1014;font-size:15px;line-height:1.5"><p style="font-size:12px;letter-spacing:3px;text-transform:uppercase;color:#8a6d3b;margin:0 0 24px">Flyleaf Frames</p>${html.join("")}<p style="margin:32px 0 0;font-size:13px;color:#777">${footer}</p></div></body></html>`,
    text: [...text, footer].join("\n"),
  };
}

const declineSentence = (data: OrderEmailData) => {
  const reason = isDeclineReason(data.declineReason) ? DECLINE_REASONS[data.declineReason].customer : null;
  return reason ? `, because ${reason}` : ".";
};

const greeting = (data: OrderEmailData) => (data.name ? `Hi ${data.name.split(" ")[0]},` : "Hi,");
const orderUrl = (data: OrderEmailData) => `${SITE_URL}/orders/${data.id}`;
const what = (data: OrderEmailData) =>
  `${data.books.length} ${data.books.length === 1 ? "book" : "books"} · ${data.product === "spineWrap" ? "spine wrap" : "full cover"}`;

export function orderEmail(kind: OrderEmailKind, data: OrderEmailData): EmailContent {
  const order = orderLabel(data.number);
  switch (kind) {
    case "confirmation":
      return render(`Your Flyleaf Frames order ${order} is confirmed`, [
        { p: greeting(data) },
        {
          p: `Thank you for your order! Your payment is in. Before printing, we check every design (you'll hear from us if anything needs changing), then print your covers and ship them to you. Your approved proof is attached.`,
        },
        { button: { label: "View your order", href: orderUrl(data) } },
        {
          heading: `Your books (in ${data.unit === "in" ? "inches" : "millimetres"})`,
          rows: data.books.map((book, index) => [
            `Book ${index + 1}`,
            `${formatLength(book.heightMm, data.unit)} tall · spine ${formatLength(book.spineMm, data.unit)} · cover ${formatLength(book.coverMm, data.unit)}`,
          ]),
        },
        { heading: "Price", rows: [...data.price.lines.map((line): [string, string] => [line.label, formatCad(line.cents)]), ["Total (CAD)", formatCad(data.totalCents)]] },
        { heading: "What you agreed to", list: data.agreements.map((agreement) => agreement.wording) },
      ]);
    case "printing":
      return render(`Your covers are being printed (order ${order})`, [
        { p: greeting(data) },
        { p: `Good news: we've checked your design and your covers (${what(data)}) are being printed now. We'll email you again with tracking as soon as they ship.` },
        { button: { label: "View your order", href: orderUrl(data) } },
      ]);
    case "shipped":
      return render(`Your covers are on their way (order ${order})`, [
        { p: greeting(data) },
        { p: `Your covers (${what(data)}) have shipped and are on their way to you.` },
        { rows: [["Tracking number", data.trackingNumber ?? "—"]] },
        { p: "When they arrive, fold along the printed marks and slip them onto your books. Measure twice, fold once!" },
        { button: { label: "View your order", href: orderUrl(data) } },
      ]);
    case "check_in":
      return render(`Did your covers fit? (order ${order})`, [
        { p: greeting(data) },
        {
          p: "Your covers should have arrived by now. We'd love to know: did everything fit? If anything is off (a fold in the wrong place, a cover a little short, or the parcel hasn't turned up), just reply to this email and we'll sort it out.",
        },
        { p: "And if they look great on your shelf, we'd love to see a photo!" },
        { button: { label: "View your order", href: orderUrl(data) } },
      ]);
    case "declined":
      return render(`We can't print order ${order}, so we've refunded you`, [
        { p: greeting(data) },
        {
          p: `Thank you for your order. We check every design before printing, and unfortunately we can't print this one${declineSentence(data)} We've refunded the full ${formatCad(data.totalCents)} to your card; it can take 5–10 days to appear.`,
        },
        ...(data.declineMessage ? [{ p: data.declineMessage }] : []),
        { p: "If you'd like to change the design and order again, or have questions, just reply to this email." },
        { button: { label: "View your order", href: orderUrl(data) } },
      ]);
  }
}

