# Flyleaf V4: Build Plan

The plan is built **one milestone at a time**. Each milestone ends with something the owner can try privately, plus a short list of numbered steps for anything they need to do themselves (for example, pasting a key into Vercel). Nothing goes public until Milestone 5 has been tested.

The full product rules are in [SPEC.md](./SPEC.md).

---

### M0: Project setup ✅
- Next.js + TypeScript + Tailwind app, deployed to Vercel (private preview).
- Supabase project: database, logins (email magic link + Google, **email verification on**) and file storage.
- Basic layout and a premium visual style: colours, type and logo.
- **Owner steps:** create the Supabase and Vercel projects; paste the keys into Vercel's settings (never into chat).

### M1: Layout engine (the maths) ✅
- `src/lib/layout/`: spine positions, gap, clearances, minimum zoom, DPI check, text fit, choosing the smallest paper size, leftover colour fill, and the price formula.
- Unit tests for each rule, including the v1 sample stack: four books, 235 mm tall, spines 42.5 / 40 / 47.5 / 22.5 mm.
- **Done when:** all the tests pass. Nothing visible yet.

### M2: Designer core ✅
- Book inputs with the mm/in toggle, the **required inches risk checkbox**, and inline validation.
- Artwork upload; drag and pinch to place it, clamped to the safe area; Recenter.
- Product choice (full cover / spine wrap), the fill colour, and the "image too small → switch to spine wrap" offer.
- DPI warning with the "I understand" checkbox.
- Text: large title (up to 500 characters), per-spine text, numbers and Roman numerals, ~10 fonts, one colour.
- Flat preview with green fold lines, gaps and the SAMPLE watermark.
- Revisions: mm/in only, collapsible books, upload spinner, text bar across the top, two script fonts, standing or stacked view with alignment, spine text direction, and a print preview of every sheet.

### M3: Print sheets
- [x] Admin settings (`/admin/settings`): paper sizes with on/off switches, prices, shipping fee per country (plus optional "everywhere else"), gap and clearances. 13×19 removed; 12×18 added (the print shop's largest).
- [x] Print sheet preview drawn from the same shape list as the print file (`src/lib/layout/drawing.ts`).
- [x] Watermarked proof ("Download a proof (PDF)" in the designer, signed-in customers, their own artwork) and clean production file (admins only), both made on the server at true size. The original picture is stored privately in Supabase Storage.
- [ ] **Done when:** a test print fits a real book. Testing on the owner's Letter printer: switch every size but Letter off in admin settings; a book fits Letter when its height is under 204 mm and 2 × cover + spine is under 267 mm.

### M4: Verified accounts and saved designs ✅
- [x] Sign-in required to save, open saved designs or download proofs. Sign-in is by emailed link or Google, so every account's email is verified. (Checkout itself arrives in M5 and checks this again.)
- [x] "Save my design" (named), "Save as new", warning on unsaved changes (closing the tab, reloading, or following a link), list of saved designs under My account with Open and Delete. Database: `supabase/migrations/0003_saved_designs.sql`.
- [x] **Done when:** the owner saves a design, reopens it from My account, and it comes back exactly as saved (picture included). Confirmed by the owner.

### M5: Checkout: the first real sale (printed & shipped)
- [x] Pricing shown in the designer from the one formula (CAD), with shipping by country from admin settings. The "Ship to" list only offers countries we ship to that Stripe also accepts, and Stripe only takes an address in the chosen country.
- [x] Checkout collects name, phone and shipping address (on Stripe's page), and has the **agreement checkboxes** (measurements and no refunds, proof approval, and the **copyright promise**, SPEC §3.3), plus the low-resolution and inches ones when they appeared. Every agreement is saved word for word with time, IP and browser. Database: `supabase/migrations/0004_orders.sql`.
- [x] Each order freezes its design, the admin settings in force, the price, a private copy of the artwork, and the watermarked proof the customer approved.
- [x] Stripe Checkout; a webhook (`/api/stripe/webhook`) marks the order paid. Signed with `STRIPE_WEBHOOK_SECRET`; unpaid checkouts are cleared when Stripe expires them.
- [x] **Copyright review:** paid orders start as "Needs review" in **Admin → Orders**; the admin downloads the proof and clicks **Approve for printing**, or **Can't print this · refund**, choosing a reason from a list plus an optional message (migration 0006); it refunds in full through Stripe and emails the customer why.
- [x] Protected-names list (Admin → Settings, one per line) shows a note in the designer when the title or spine text mentions one, and flags the order in Admin → Orders. (Says "we can't print"; it will offer PDFs once PDF downloads are switched on.)
- [x] Admin production queue: new → printing → packed → shipped (tracking number required); print file download per order.
- [x] Customer: order page with status, price, approved proof and agreements; "My orders" under My account.
- [x] **Customer emails** through Resend (from orders@flyleafframes.com, replies to the owner's Gmail): confirmation with the proof attached, being printed, shipped with tracking, and refunded (with the decline reason). Logged on each order (`email_log`, migration 0005); each sent at most once.
- [x] "Did it fit?" check-in 14 days after shipping: a daily Vercel job (`vercel.json`, `/api/cron/check-in`, needs `CRON_SECRET` in Vercel).
- [ ] Folding video link in the shipped and check-in emails, once it's recorded.
- [ ] Admin setting **"Offer PDF downloads" (off by default)**. When it's on, PDF delivery appears at checkout.
- [ ] **Done when:** the owner buys their own design end to end with a Stripe test card, then with a real card. Test card: ✅ done (paid, webhook delivered, approved, print file, shipped). Real card: after the switch to live keys.

### M6: Design library and admin authoring
- Admin: create and edit designs with separate **spine modes** (continuous / same / per book) and **cover modes** (continuous / same / per book). This covers Continuous, Spine and Cover, Collection (continuous spines + different covers), fully individual, and Repeating.
- Drafts, required files, feature toggles and the default fill colour.
- Storefront: library grid, search by title and tags, "from" prices, and "Upload your own".
- Design stats.

### M7: Fulfilment
- Decide: the owner prints and ships, **or** hand off to a print shop.
- Then either add live shipping rates and labels, or send print files and order details to the print shop automatically.
- **Chargeback evidence pack** download for each order.

### M8: ISBN help
- Title and size lookup from Open Library / Google Books, which the customer confirms.
- Auto book titles on the spines.
- Community size suggestions once the admin threshold is reached.

### M9: Polish
- Realistic shelf mockup preview.
- First-visit tooltips (3–4, can be skipped).
- How-to-measure diagram plus the owner's measuring video; the folding video in emails.
- Reorder flow, including the "design has changed" notice.
- A final premium design pass on the storefront and designer.

### Before launch: checklist (must all be done before going public)
- [x] Buy the Flyleaf Frames web address and connect it in Vercel → Settings → Domains. Bought flyleafframes.com and flyleafframes.ca; **www.flyleafframes.com is the main address** (the others redirect to it; Stripe doesn't follow redirects, so webhooks must use the www address). The .ca was still waiting for the registry on 2026-12-08.
- [x] Update Supabase → Authentication → URL Configuration: Site URL `https://www.flyleafframes.com`, Redirect URLs include `https://www.flyleafframes.com/**` and `https://flyleafframes.com/**`. Stripe test webhook moved to `https://www.flyleafframes.com/api/stripe/webhook` (confirmed 200).
- [x] Add **Privacy policy** (`/privacy`) and **Terms of service** (`/terms`) pages, linked in the footer and agreed to at checkout. Terms include the no-refunds-for-customer-measurements rule and the copyright and trademark rule (SPEC §3.3). **Drafts: the lawyer check below should cover them too.**
- [ ] Quick check with a lawyer on the copyright rule (especially selling PDFs that use copyrighted titles or images, even for personal use), and on the draft Terms and Privacy pages.
- [ ] Google sign-in: in Google Cloud → Google Auth Platform → **Branding**, add the logo, home page, privacy and terms links, and the new domain under Authorized domains; add the domain to the web client's JavaScript origins; then **Audience → Publish app**. It's in "Testing" until then, so only listed test users can use Google sign-in.
- [ ] Optional: a custom Supabase auth domain, so Google's screen says Flyleaf Frames instead of the supabase.co address.
- [x] Connect Resend for sign-in and order emails (domain verified, RESEND_API_KEY in Vercel, Supabase custom SMTP).
- [ ] Switch Stripe from test mode to live keys: a live **restricted** key (permissions: Checkout Sessions write, PaymentIntents read, Refunds write) and a live webhook to `https://www.flyleafframes.com/api/stripe/webhook` (same 4 events, Snapshot payloads), pasted into Vercel in place of the test values, then redeploy.
- [ ] Open the shop: set `ORDERS_OPEN = true` in `src/lib/launch.ts`. Until then the home page says "Coming soon", visitors see no menu, the designer and My account send non-admins back to the home page, search engines only see the home page, and only admins can check out.
- [ ] Deploy workflow: stop pushing straight to `main`; use preview branches and merge only after approval (see CLAUDE.md).

### Later
- Outside sellers: seller sign-up, their own designs, their own fees and payouts.
- Automatic saving, order audit history, custom watermark text, optional book flaps.
- Spine wrap covers designed by the customer (for now they're a plain colour).
