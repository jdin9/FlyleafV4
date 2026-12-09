import type { Metadata } from "next";
import { LEGAL_CONTACT_EMAIL, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of service — Flyleaf Frames" };

// Draft wording: to be checked by a lawyer before launch (see MILESTONES.md, "Before launch").
export default function TermsPage() {
  return (
    <LegalPage title="Terms of service">
      <p>
        These terms cover your use of flyleafframes.com and any order you place with Flyleaf Frames, a business based in Ontario, Canada
        (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By creating an account or placing an order, you agree to them. If you have a question, email{" "}
        <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
      </p>

      <h2>1. Your account</h2>
      <p>
        You need an account with a verified email address to save designs and order. Keep your sign-in to yourself; you&rsquo;re responsible
        for what happens under your account. The details you give us (name, address, phone) must be accurate.
      </p>

      <h2>2. Made to your measurements</h2>
      <ul>
        <li>Every cover is custom-made from the measurements you enter. Please measure carefully.</li>
        <li>
          <strong>Because covers are made to your measurements, we can&rsquo;t offer refunds or returns when they don&rsquo;t fit because a
          measurement was wrong.</strong> You agree to this with a tick box before paying.
        </li>
        <li>If you choose to measure in inches, small rounding differences can affect the fit. You accept that risk when you choose inches.</li>
      </ul>

      <h2>3. Your proof</h2>
      <p>
        Before paying, you approve a proof: the print sheets exactly as they&rsquo;ll be printed. We print what you approve. Colours on
        screens vary, so printed colours may look slightly different, and trimming and folding by hand can vary by a millimetre or two. If
        we warned you that your picture may print blurry and you continued, we can&rsquo;t refund for sharpness.
      </p>

      <h2>4. What you upload, and what we can print</h2>
      <ul>
        <li>
          You must own, or have permission to use, every picture and every piece of text in your design. You&rsquo;re responsible for what
          you upload.
        </li>
        <li>
          <strong>We don&rsquo;t print copyrighted or trademarked material that isn&rsquo;t yours:</strong> images, logos, characters, or the
          titles of books and series still under copyright (for example, a screenshot of a film set or a series&rsquo; title lettering).
          Works in the public domain, such as many older classics, are fine, and so are your own or generic pictures, on any set of books.
        </li>
        <li>
          We review every order before printing. If we can&rsquo;t print a design, we&rsquo;ll tell you why and refund you in full.
        </li>
        <li>
          You keep the rights to your pictures. You give us permission to store, display and print them only to make and deliver your order
          and to show you your saved designs.
        </li>
      </ul>

      <h2>5. Prices and payment</h2>
      <p>
        Prices are in Canadian dollars and shown before you pay, including shipping to the country you choose. Payment is handled by Stripe;
        we never see your full card number. Your order is confirmed once payment goes through. The price you paid is locked in, even if our
        prices change later.
      </p>

      <h2>6. Changes and cancellations</h2>
      <p>
        If you need to change or cancel an order, reply to your confirmation email as soon as you can. If we haven&rsquo;t started printing,
        we&rsquo;ll refund you in full. Once printing has started, we can&rsquo;t cancel it.
      </p>

      <h2>7. Shipping</h2>
      <p>
        We ship from Canada. Delivery times are estimates and depend on the carrier. If your parcel is lost or arrives damaged, email us
        within 14 days of delivery (or of the expected delivery date) with photos if it&rsquo;s damaged, and we&rsquo;ll work with you to
        reprint or refund. Customs fees or import taxes outside Canada are yours to pay.
      </p>

      <h2>8. Chargebacks</h2>
      <p>
        If something&rsquo;s wrong, please contact us first; we&rsquo;re happy to help. We keep a record of each order (the agreements you
        ticked, your proof, the emails we sent and the tracking) and may share it with your bank if a payment is disputed.
      </p>

      <h2>9. Our responsibility</h2>
      <p>
        We make every cover with care. To the extent the law allows, our total responsibility for any order is limited to what you paid for
        it, and we aren&rsquo;t responsible for indirect losses. Nothing in these terms takes away rights you have under consumer protection
        law.
      </p>

      <h2>10. Changes to these terms</h2>
      <p>
        We may update these terms; the date at the top shows the latest version. Orders follow the terms in place when they were placed.
        These terms are governed by the laws of Ontario and of Canada.
      </p>
    </LegalPage>
  );
}
