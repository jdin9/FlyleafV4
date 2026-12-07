# Flyleaf V4: Product Spec

> This combines the original Flyleaf (v1) and flyleaf-v2 with the owner's answers from the December 2026 planning Q&A.
> When this spec and older repos disagree, **this spec wins**.
> The build order is in [MILESTONES.md](./MILESTONES.md).

---

## 1. What Flyleaf is

Flyleaf lets people design **matching dust jackets or spine wraps for a set of books** from one piece of artwork. When the books sit side by side on a shelf, the picture lines up across the spines.

Customers either pick a design from the Flyleaf library or upload their own image. They enter their books' measurements, position the artwork and add text, check a realistic preview, and pay. They then receive a **print-ready PDF**, or **printed jackets shipped to them**.

**What "better than v1/v2" means:**

1. **Finish it.** Real accounts, real payments, real PDFs and real orders, not only previews.
2. **Easy to use.** Someone who has never measured a book can complete an order without help.
3. **Premium feel.** The storefront and designer look polished and trustworthy.

---

## 2. People and roles

| Role | Launch? | What they do |
|---|---|---|
| **Customer** | ✅ | Signs in (required), designs, saves stacks, orders, reorders |
| **Admin (the owner)** | ✅ | Creates library designs, sets prices, paper sizes and production settings, prints and ships orders |
| **Outside seller** | Later | Lists their own designs and sets their own fees. Build the data model so this can be added without a rewrite. |

Accounts are **required** to save a design or place an order. Sign-in is by email (magic link) and Google.

---

## 3. Products and delivery

### 3.1 Product type (the customer chooses)

| Product | What gets printed for each book |
|---|---|
| **Full dust jacket** | Back flap + back cover + spine + front cover + front flap |
| **Spine wrap** | The spine plus a **2 cm wrap** onto each cover (the strip you see on the shelf) |

### 3.2 Delivery (the customer chooses)

| Delivery | Price includes | What happens after payment |
|---|---|---|
| **PDF download** | Base + sheets | A clean (no watermark) PDF to download right away, also kept in their account |
| **Printed & shipped** | Base + packaging + sheets + calculated shipping | The order joins the admin production queue; the admin prints, packs and ships it, then marks it shipped with a tracking number |

---

## 4. Design library

### 4.1 Design types

| Type | Meaning |
|---|---|
| **Continuous** | One image spans every spine (and the covers) side by side. Each book's jacket is cut from the shared image, centred on that book's spine. |
| **Spine and Cover** | Shared spine artwork, with separate front and back cover artwork used on every book |
| **Collection** | A set where each book gets its own variation: per-book spine, front and back art, and optionally a suggested title |
| **Repeating** | One pattern tiled or repeated the same way on every book |

### 4.2 Admin design authoring

- **Required:** title (up to 100 characters) and the artwork each type needs (for example, Continuous needs a spine/wide image).
- **Optional:** tags (up to 20), listing photos (one main plus extras).
- **Feature toggles** for each design decide which customer options appear: large title, custom spine text, auto book titles, numbers or Roman numerals, spine-wrap allowed, full-jacket allowed.
- **Background colour** (eyedropper) for flaps and any area the artwork doesn't cover.
- **Draft or Published.** Publishing is blocked until every required file is uploaded.
- Uploaded images are checked for resolution when they're added.

### 4.3 Customer uploads

Customers can **upload their own artwork** (JPG or PNG) instead of choosing from the library. The same rules apply to their uploads.

---

## 5. The designer

### 5.1 Entering books

- Each book has: **ISBN** (optional, 13 digits), **height**, **spine width** and **cover width**, plus **flap width** for full jackets.
- **Units:** a toggle for **mm / cm / in**. Everything is stored in mm internally.
  - mm is the default and is labelled "recommended".
  - When the customer picks inches, show a gentle note: *"Inches are less precise for jackets — a small rounding error can mean a loose or tight fit. mm is safest."*
- Books can be **added, removed and reordered** (drag). At least one book is always kept.
- **There's no fixed maximum number of books.** The practical limit is artwork quality: more books stretch the image further. See §5.4.
- **Help with measuring:**
  - a visual diagram next to the inputs showing where height, spine, cover and flap are measured
  - short tips (e.g. "measure the spine at its thickest point")
  - a short **how-to-measure video** (the owner supplies it)
- Validation problems appear **inline with a plain explanation**. Inputs are never silently blocked or changed.

### 5.2 ISBN lookup

- When a valid ISBN is entered, look up the **title** and any **dimensions** from free book databases (Open Library, then Google Books).
  - The title fills the "auto book title" spine text.
  - Any dimensions found are offered as a **suggestion the customer must confirm**. They're never applied silently.
  - If the lookup fails, leave the fields blank with no error.
- **Community sizes:** every confirmed order records the ISBN and the measurements used.
  - Once one ISBN has **enough consistent submissions**, Flyleaf suggests that size to the next customer (*"Most people measured this book at …"*).
  - The default threshold is at least 5 submissions within ±1 mm; the admin can change it.
  - Until the threshold is reached, nothing is suggested.

### 5.3 Artwork placement

- **Drag and pinch directly on the preview** to move and zoom. Mouse wheel or trackpad zooms on desktop. A **Recenter** button resets the position.
- Movement and zoom are **clamped** so the artwork always covers the required area:
  - at least **2 mm above** the tallest book
  - lined up with the bottom of the books
  - at least **2 cm past both outer spines** for spine wraps, or past the outer cover and flap edges for full jackets
- When books are added, the artwork **quietly zooms out** just enough to keep covering the required area.
- **Gap between spines:** an **admin setting** (default **2 mm**). It's always drawn in the preview. Customers can't change it.

### 5.4 Artwork quality and size checks

- **Low resolution:** if the artwork would print below **300 DPI** at its final size:
  - show a warning
  - the customer **must tick "I understand this may print blurry"** before they can order
  - recalculate whenever books or zoom change
- **Too small to cover full jackets:** if the image can't cover every cover and flap, offer to **switch to Spine wrap**. If the customer says no, go back to the last placement that did cover everything.

### 5.5 Text

All text styles share one **font list** (about 10 curated, print-tested fonts) and one **colour picker**.

| Text | Rules |
|---|---|
| **Large title** | One title across all spines. Must stay inside the combined spine area and within the shortest book's height. The character cap is to be confirmed (placeholder: 500). |
| **Custom spine text** | Free text on each spine |
| **Auto book titles** | From the ISBN lookup, one per spine |
| **Numbers / Roman numerals** | 1, 2, 3… or I, II, III… on each spine |

- Spine text automatically fits each spine's width and stays within the shortest book's height.
- If text won't fit, **block the change and explain why**. Text is never cut off silently.
- The admin's toggles for each design decide which of these options appear.

### 5.6 Previews

1. **Flat editing view:** all spines side by side, with see-through outlines, the gaps, green fold lines and the **SAMPLE** watermark. Artwork that won't print is shown lightly greyed out.
2. **Shelf mockup:** a realistic "on the shelf" picture of the finished set, for confidence and for sharing.
3. **Print sheet preview:** each sheet exactly as it will print, with the SAMPLE watermark until the order is paid.

### 5.7 Saving

- A manual **"Save my stack"** button. Saved stacks need a name the customer enters.
- Warn the customer if they try to leave with unsaved changes. (Automatic saving can come later.)
- **Reorder** opens a saved stack for editing. If the library design has changed since then, tell the customer and start a fresh order with the new version.

### 5.8 First-time help

- 3–4 short **tooltips** on the first visit (books → artwork → text → order). They can be skipped and never show again once dismissed.

---

## 6. Print output (PDF)

- **Paper sizes:** the admin keeps a list of sizes (name, width, height, price per sheet). For each jacket the app picks the **smallest size it fits on**.
  - If a jacket doesn't fit the largest size, explain that before checkout.
- **One jacket (or spine wrap) per sheet.**
- Each sheet shows:
  - the jacket centred, with precise **fold guides** at the spine and cover/flap edges (green on proofs; production style is to be confirmed)
  - the **order number and book number** in the top-left corner
  - the ISBN or book label, if there is one
- **The proof and the final PDF are drawn by the same code** as the on-screen print preview, so what customers see is what prints.
- Paid PDFs have no watermark. Proofs say **SAMPLE**.
- Output is vector wherever possible: text as real text with embedded fonts, and the artwork embedded at full resolution.

---

## 7. Pricing (CAD)

```
Order total (PDF)     = base fee + (sheets × digital sheet price for each sheet's size)
Order total (printed) = base fee + packaging fee + (sheets × print sheet price for each sheet's size) + shipping
(Later, with outside sellers: + seller base fee + sheets × seller sheet fee)
```

- The admin sets: base fee, packaging fee, and a print price and digital price for **each paper size**.
- **Every price shown anywhere comes from this one formula** (storefront "from" prices, the designer, checkout and admin reports).
- A placed order **keeps the prices it was charged**, even if the admin changes prices later.
- **Shipping:** calculated live from a carrier service (see §9) using the package size and weight from the sheet count.
- Currency: **CAD only**.

---

## 8. Admin area

- **Production queue:** new orders, then printing, packed, shipped (with tracking). Download a single PDF or a batch. PDF-only orders appear in a separate list.
- **Designs:** create and edit library designs (§4.2), plus simple stats (views, saves, orders, revenue) by today, week, month, year or all time.
- **Settings:**
  - paper sizes and prices
  - base and packaging fees
  - spine gap
  - spine-wrap allowance (2 cm)
  - clearances
  - DPI warning level
  - community-size threshold
  - the font list
- **Customers and orders:** search, view, resend a PDF link, refund (through Stripe).

---

## 9. Technology

| Area | Choice | Why |
|---|---|---|
| App | **Next.js (App Router) + TypeScript + Tailwind** | Same base as v1/v2 |
| Hosting | **Vercel** | Owner already uses it |
| Database, logins, file storage | **Supabase** (Postgres, Auth, Storage) | Owner already uses it. Row-level security keeps each customer's data private. |
| Payments | **Stripe Checkout** (CAD) | Simplest secure checkout. Stripe webhooks mark orders as paid. |
| Shipping rates & labels | Carrier API through **Canada Post**, or an aggregator (e.g. EasyPost or Shippo) | Decide in Milestone 7 |
| PDF generation | **pdf-lib** on the server, from the shared layout engine | Accurate to the millimetre. One code path for proofs and final PDFs. |
| ISBN data | Open Library, then Google Books | Free |

### Engineering rules

- **All layout math lives in one place:** a pure TypeScript module (`src/lib/layout/`) with unit tests. This covers spine positions, gaps, clearances, minimum zoom, DPI, text fit, paper choice and price.
  - The designer, the previews and the PDF generator all call it. Screens never calculate layout themselves.
- Everything is stored in **mm**. Converting to cm or inches only happens on screen.
- No secrets in the code or chat. Keys go into the Vercel and Supabase settings screens.
- Each milestone is tested privately before anything public changes.

---

## 10. Data model (first draft)

- `profiles`: user id, name, role (customer / admin / seller-later)
- `settings`: one row with the gap, clearances, fees, DPI level and community threshold
- `paper_sizes`: name, width_mm, height_mm, print_price, digital_price, active
- `fonts`: name, file, active
- `designs`: title, type, status (draft/published), tags, toggles, background colour, version, owner (admin now, sellers later)
- `design_assets`: design, role (spine/front/back/pattern/listing photo), book index (for collections), file, pixel size
- `stacks`: owner, name, product (jacket/spine wrap), design or uploaded artwork, placement (zoom/offset), text settings, unit preference, design version used
- `stack_books`: stack, position, isbn, title, height_mm, spine_mm, cover_mm, flap_mm, custom text
- `orders`: owner, stack snapshot (frozen copy), delivery type, price breakdown (frozen), Stripe ids, status, shipping address, tracking
- `order_sheets`: order, book, paper size, PDF file
- `isbn_measurements`: isbn, height/spine/cover/flap in mm, source order. Used for community suggestions.

---

## 11. Open questions (with the default used until they're answered)

1. **Large-title character cap.** Default: 500.
2. **Flap width:** customer-entered, or a standard value? Default: customer enters it, pre-filled with 75 mm.
3. **Fold guides on the final print:** green lines, small crop marks, or nothing? Default: small crop marks at the edges only.
4. **Paper weight / stock for printed orders.** v1 noted 28 lb colour. Confirm.
5. **Which carrier/shipping service.** Decide in Milestone 7.
6. **Refund / reprint policy** when a customer's measurements were wrong.
7. **The how-to-measure video:** the owner records it, or we use a simple animation.
