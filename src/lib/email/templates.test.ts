import { describe, expect, it } from "vitest";
import { orderEmail, type OrderEmailData } from "./templates";

const data: OrderEmailData = {
  id: "5723bd98-2e6a-4cf2-9b9e-913ed06776a6",
  number: 1005,
  name: "Sam <Reader>",
  product: "fullCover",
  books: [{ heightMm: 235, spineMm: 42.5, coverMm: 150, isbn: "", customText: "" }],
  unit: "mm",
  price: { lines: [{ label: "Base fee", cents: 1500 }, { label: "Shipping", cents: 1500 }], totalCents: 3000 },
  totalCents: 3000,
  shipCountry: "CA",
  agreements: [{ kind: "proof", wording: "I approve the proof as shown." }],
  trackingNumber: "LX123",
};

describe("order emails", () => {
  it("confirms the order with measurements, price, agreements and a link", () => {
    const email = orderEmail("confirmation", data);
    expect(email.subject).toBe("Your Flyleaf Frames order #1005 is confirmed");
    expect(email.text).toContain("Book 1: 235 mm tall · spine 42.5 mm · cover 150 mm");
    expect(email.text).toContain("Total (CAD): $30.00");
    expect(email.text).toContain("- I approve the proof as shown.");
    expect(email.text).toContain("https://www.flyleafframes.com/orders/5723bd98-2e6a-4cf2-9b9e-913ed06776a6");
    expect(email.text).toContain("Hi Sam,");
  });

  it("escapes what customers typed", () => {
    const email = orderEmail("confirmation", { ...data, name: "<b>Sam</b> x" });
    expect(email.html).toContain("Hi &lt;b&gt;Sam&lt;/b&gt;,");
    expect(email.html).not.toContain("<b>Sam");
  });

  it("includes tracking when shipped, and the refund when declined", () => {
    expect(orderEmail("shipped", data).text).toContain("Tracking number: LX123");
    expect(orderEmail("declined", data).text).toContain("refunded the full $30.00");
    const declined = orderEmail("declined", { ...data, declineReason: "low_quality", declineMessage: "A larger photo would work." }).text;
    expect(declined).toContain("can't print this one, because the picture's resolution is too low to print sharply at this size.");
    expect(declined).toContain("A larger photo would work.");
    expect(orderEmail("confirmation", data).text).not.toContain("to Canada");
    expect(orderEmail("printing", data).subject).toBe("Your covers are being printed (order #1005)");
  });
});

describe("check-in email", () => {
  it("asks whether the covers fit", () => {
    const email = orderEmail("check_in", data);
    expect(email.subject).toBe("Did your covers fit? (order #1005)");
    expect(email.text).toContain("did everything fit?");
  });
});
