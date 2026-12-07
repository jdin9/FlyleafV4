# Flyleaf V4: Build Plan

The plan is built **one milestone at a time**. Each milestone ends with something the owner can try privately, plus a short list of numbered steps for anything they need to do themselves (for example, pasting a key into Vercel). Nothing goes public until Milestone 5 has been tested.

The full product rules are in [SPEC.md](./SPEC.md).

---

### M0: Project setup
- Next.js + TypeScript + Tailwind app, deployed to Vercel (private preview).
- Supabase project: database, logins (email magic link + Google, **email verification on**) and file storage.
- Basic layout and a premium visual style: colours, type and logo.
- **Owner steps:** create the Supabase and Vercel projects; paste the keys into Vercel's settings (never into chat).

### M1: Layout engine (the maths)
- `src/lib/layout/`: spine positions, gap, clearances, minimum zoom, DPI check, text fit, choosing the smallest paper size, leftover colour fill, and the price formula.
- Unit tests for each rule, including the v1 sample stack: four books, 235 mm tall, spines 42.5 / 40 / 47.5 / 22.5 mm.
- **Done when:** all the tests pass. Nothing visible yet.

### M2: Designer core
- Book inputs with the mm/cm/in toggle, the **required inches risk checkbox**, and inline validation.
- Artwork upload; drag and pinch to place it, clamped to the safe area; Recenter.
- Product choice (full cover / spine wrap), the fill colour, and the "image too small → switch to spine wrap" offer.
- DPI warning with the "I understand" checkbox.
- Text: large title (up to 500 characters), per-spine text, numbers and Roman numerals, ~10 fonts, one colour.
- Flat preview with green fold lines, gaps and the SAMPLE watermark.

### M3: Print sheets
- Admin settings for paper sizes and prices, gap and clearances.
- Print sheet preview, using the same drawing code as the print file.
- Watermarked proof and clean production file, both generated on the server.
- **Done when:** a test print fits a real book.

### M4: Verified accounts and saved designs
- Sign-in required, and checkout blocked until the email is verified.
- "Save my design" (named), warning on unsaved changes, list of saved designs, reopen and edit.

### M5: Checkout: the first real sale (printed & shipped)
- Pricing shown everywhere from the one formula (CAD), with flat-rate shipping for now.
- Checkout collects name, phone and shipping address, and has the **agreement checkboxes** (measurements and no refunds, proof approval). Every agreement is saved with time and IP.
- Stripe Checkout with Radar; a webhook marks the order paid and freezes the prices, design and proof.
- **Customer emails:** confirmation with the proof, printing, shipped with tracking and the folding video, and the "did it fit?" check-in. All logged on the order.
- Admin production queue: new → printing → packed → shipped; print file downloads.
- Admin setting **"Offer PDF downloads" (off by default)**. When it's on, PDF delivery appears at checkout.
- **Done when:** the owner buys their own design end to end with a Stripe test card, then with a real card.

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

### Later
- Outside sellers: seller sign-up, their own designs, their own fees and payouts.
- Automatic saving, order audit history, custom watermark text, optional book flaps.
