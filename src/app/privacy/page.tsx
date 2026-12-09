import type { Metadata } from "next";
import { LEGAL_CONTACT_EMAIL, LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy — Flyleaf Frames" };

// Draft wording: to be checked by a lawyer before launch (see MILESTONES.md, "Before launch").
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy">
      <p>
        Flyleaf Frames, based in Ontario, Canada, collects only what it needs to make and deliver your covers. This page explains what that
        is, why, and your choices. We follow Canada&rsquo;s privacy law (PIPEDA). Questions or requests:{" "}
        <a href={`mailto:${LEGAL_CONTACT_EMAIL}`}>{LEGAL_CONTACT_EMAIL}</a>.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Your account:</strong> your email address, and your name if you sign in with Google.
        </li>
        <li>
          <strong>Your designs:</strong> the pictures you upload, your book measurements and text, and the designs you save.
        </li>
        <li>
          <strong>Your orders:</strong> your name, shipping address and phone number, what you ordered and paid, and the tracking number.
        </li>
        <li>
          <strong>Your agreements:</strong> the boxes you tick at checkout, with the time, your IP address and your browser, so there&rsquo;s a
          clear record of what was agreed.
        </li>
        <li>
          <strong>Payments:</strong> handled by Stripe. We see that you paid and the last digits of your card, never the full card number.
        </li>
      </ul>

      <h2>Why we use it</h2>
      <ul>
        <li>To make, print and ship your covers, and to show you your designs and orders.</li>
        <li>To email you about your order (confirmation, printing, shipping and a check-in afterwards). We don&rsquo;t send marketing emails.</li>
        <li>To prevent fraud and to answer payment disputes.</li>
        <li>To keep the records the law requires, such as for taxes.</li>
      </ul>
      <p>We never sell your information.</p>

      <h2>Who helps us</h2>
      <p>We use a few trusted services, which may store information outside Canada (for example in the United States):</p>
      <ul>
        <li>Vercel, which hosts the website.</li>
        <li>Supabase, which stores accounts, designs, pictures and orders.</li>
        <li>Stripe, which processes payments and screens for fraud.</li>
        <li>Resend, which sends our emails.</li>
        <li>Google, if you choose to sign in with Google.</li>
        <li>The shipping carrier, who gets your name and address to deliver your parcel.</li>
      </ul>

      <h2>Cookies</h2>
      <p>We use cookies only to keep you signed in. We don&rsquo;t use advertising or tracking cookies.</p>

      <h2>How long we keep it</h2>
      <p>
        Saved designs and pictures stay until you delete them or your account. Order records, including agreements, are kept for as long as
        the law requires for tax and payment records, usually six years, then deleted.
      </p>

      <h2>Your choices</h2>
      <p>
        You can see your designs and orders under My account, and delete saved designs there. To get a copy of your information, correct it,
        or delete your account, email us and we&rsquo;ll respond within 30 days. If you&rsquo;re not satisfied with our answer, you can
        contact the Office of the Privacy Commissioner of Canada.
      </p>

      <h2>Changes</h2>
      <p>If we change this policy, we&rsquo;ll update the date at the top.</p>
    </LegalPage>
  );
}
