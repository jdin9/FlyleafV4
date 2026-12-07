# Flyleaf V4: Build Plan

The plan is built **one milestone at a time**. Each milestone ends with something the owner can try privately, plus a short list of numbered steps for anything they need to do themselves (for example, pasting a key into Vercel). Nothing goes public until Milestone 5 has been tested.

The full product rules are in [SPEC.md](./SPEC.md).

---

### M0: Project setup
- Next.js + TypeScript + Tailwind app, deployed to Vercel (private preview).
- Supabase project: database, logins (email magic link + Google) and file storage.
- Basic layout and a premium visual style: colours, type and logo.
- **Owner steps:** create the Supabase and Vercel projects; paste the keys into Vercel's settings (never into chat).

### M1: Layout engine (the maths)
- `src/lib/layout/`: spine positions, gap, clearances, minimum zoom, DPI check, text fit, choosing the smallest paper size, and the price formula.
- Unit tests for each rule, including the v1 sample stack: four books, 235 mm tall, spines 42.5 / 40 / 47.5 / 22.5 mm.
- **Done when:** all the tests pass. Nothing visible yet.

### M2: Designer core
- Book inputs with the mm/cm/in toggle and inline validation.
- Artwork upload; drag and pinch to place it, clamped to the safe area; Recenter.
- Product choice (full jacket / spine wrap) and the "image too small → switch to spine wrap" offer.
- DPI warning with the "I understand" checkbox.
- Text: large title, per-spine text, numbers and Roman numerals, ~10 fonts, one colour.
- Flat preview with fold lines, gaps and the SAMPLE watermark.

### M3: Print sheets and PDFs
- Admin settings for paper sizes and prices, gap and clearances.
- Print sheet preview, using the same drawing code as the PDF.
- Watermarked proof PDF generated on the server.
- **Done when:** a test print fits a real book.

### M4: Accounts and saved stacks
- Sign in is required to save or order.
- "Save my stack" (named), warning on unsaved changes, list of saved stacks, reopen and edit.

### M5: Checkout: the first real sale (PDF delivery)
- Pricing shown everywhere from the one formula (CAD).
- Stripe Checkout; a webhook marks the order paid, freezes the prices and design, and makes a clean PDF.
- Order history with downloads.
- **Done when:** the owner buys their own design end to end with a Stripe test card, then with a real card.

### M6: Design library and admin authoring
- Admin: create and edit designs of all 4 types (Continuous, Spine and Cover, Collection, Repeating), with drafts, required files, feature toggles and background colour.
- Storefront: library grid, search by title and tags, "from" prices, and "Upload your own".
- Design stats.

### M7: Printed & shipped
- Choose the shipping service; calculate shipping in checkout; collect the shipping address.
- Production queue: new → printing → packed → shipped (with tracking); batch PDF download.
- Email the customer when an order ships.

### M8: ISBN help
- Title and size lookup from Open Library / Google Books, which the customer confirms.
- Auto book titles on the spines.
- Community size suggestions once the admin threshold is reached.

### M9: Polish
- Realistic shelf mockup preview.
- First-visit tooltips (3–4, can be skipped).
- How-to-measure diagram and video.
- Reorder flow, including the "design has changed" notice.
- A final premium design pass on the storefront and designer.

### Later
- Outside sellers: seller sign-up, their own designs, their own fees and payouts.
- Automatic saving, order audit history, custom watermark text.
