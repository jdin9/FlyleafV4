# Flyleaf V4: Product Spec

> This combines the original Flyleaf (v1) and flyleaf-v2 with the owner's answers from the December 2026 planning Q&A.
> When this spec and older repos disagree, **this spec wins**.
> The build order is in [MILESTONES.md](./MILESTONES.md).

---

## 1. What Flyleaf is

**Flyleaf Frames** (the brand name customers see) is a **custom book cover designer**. Customers design printed covers (dust jackets or spine wraps) for one book or a whole set. They pick a design from the Flyleaf library or upload their own artwork, enter their books' measurements, adjust the design and text, check a realistic preview, and order **printed covers shipped to them**.

Some designs run one image across every spine, so the set forms a picture on the shelf. Many won't: a design can repeat on every book, give each book its own artwork, or mix the two (see §4).

**What "better than v1/v2" means:**

1. **Finish it.** Real accounts, real payments, real orders and real print files, not only previews.
2. **Easy to use.** Someone who has never measured a book can complete an order without help.
3. **Premium feel.** The storefront and designer look polished and trustworthy.

---

## 2. People and roles

| Role | Launch? | What they do |
|---|---|---|
| **Customer** | ✅ | Signs in with a verified account, designs, saves, orders, reorders |
| **Admin (the owner)** | ✅ | Creates library designs, sets prices, paper sizes and production settings, handles orders |
| **Outside seller** | Later | Lists their own designs and sets their own fees. Build the data model so this can be added without a rewrite. |

### 2.1 Why accounts are required: verified customers and fewer chargebacks

Customers must have a **verified account** to save a design or place an order. The goal is to **reduce chargebacks** by knowing who each customer is and keeping a clear record of every communication and agreement.

- Sign-in uses email (magic link) or Google. **The email must be verified before checkout.**
- At checkout, collect the customer's name, shipping address and phone number. Use Stripe's fraud checks (Radar, and 3-D Secure when the bank asks for it).
- **Agreements the customer must tick before paying:**
  - "I measured my books and the measurements are correct. Covers made to my measurements can't be refunded."
  - "I approve the proof as shown." (The proof image is saved with the order.)
  - The low-resolution and inches warnings, if they appeared (§5.1, §5.4).
- **Each agreement is saved** with the time, the account, the IP address and the exact wording shown.
- **Lots of customer emails** (§8). Every email sent is logged on the order.
- If a chargeback comes in, the admin can **download an evidence pack** for that order: account details, agreements, the proof, the email log and the tracking number.

---

## 3. Products and delivery

### 3.1 Product type (the customer chooses)

| Product | What gets printed for each book |
|---|---|
| **Full cover** | Back cover + spine + front cover. The picture carries on past the covers out to the sheet edge; any paper it doesn't reach stays **white** (no separate flaps in this version). |
| **Spine wrap** | The artwork covers the spine plus a **2 cm wrap** onto each cover. It still prints on paper for the **whole cover** (same paper size as a full cover) and wraps the whole book: past the wrap, the front and back covers are a plain **cover colour** the customer picks. (Designing the covers themselves can come in a later version.) |

### 3.2 Delivery

| Delivery | Available | Price includes |
|---|---|---|
| **Printed & shipped** | Always | Base + packaging + sheets + shipping |
| **PDF download** | **Only when the admin turns it on** (setting, **off by default**) | Base + sheets |

How printed orders are fulfilled (printed and shipped by the owner, or handed to a print shop) is **to be decided** (§11). Until then:

- the order goes into the admin production queue
- shipping is a fee per country the admin sets, plus an optional fee for everywhere else (off = we don't ship there)
### 3.3 Copyright and trademarks: what we print

**The rule:** Flyleaf prints covers for any book, but it won't print someone else's copyrighted or trademarked work.

| On the cover | Printed & shipped | PDF download (personal use only) |
|---|---|---|
| Customer's own photo or art, or a generic picture (a castle, a forest, a pattern) | ✅ on any book or series | ✅ |
| Numbers, Roman numerals, the customer's own words | ✅ on any book or series | ✅ |
| **Titles of books still under copyright** (e.g. *Harry Potter and…*) | ❌ | ✅ personal use only |
| **Titles of public-domain books** (e.g. *Frankenstein*, *Pride and Prejudice*) | ✅ | ✅ |
| **Copyrighted or trademarked images**: film stills, screenshots, official cover art, logos, characters (e.g. a screenshot of Hogwarts) | ❌ | ✅ personal use only |

Example: a picture of a castle with Roman numerals on a Harry Potter set is fine to print. A screenshot of Hogwarts, or the words "Harry Potter" on the spines, is not.

**How it's enforced** (no automatic check can judge this reliably, so it's layered):

1. **Customer promise at checkout** (saved as an agreement, §2.1): *"My design doesn't use anyone else's copyrighted or trademarked images, logos or characters. If it uses a copyrighted book title, I'll order it as a PDF for personal use only."*
2. **Admin approval before printing:** every printed order waits in the queue as **"Needs review"** until the admin looks at the proof and clicks **Approve for printing** or **Can't print this**. Declining offers the customer a refund, or a switch to the PDF download where allowed.
3. **A warning while designing:** titles typed into the designer are checked against a short, admin-editable **list of protected names** (e.g. Harry Potter, Hogwarts, Marvel, Disney). A match shows a friendly note that the design can only be ordered as a PDF for personal use. This is a nudge, not a guarantee: step 2 is the real check.
4. **Terms of service** spell out the rule, that refusals are refunded, and that customers are responsible for what they upload.

Whether a title is public domain depends on the author's death date (in Canada, generally 70 years after the author died). The admin decides during review; a list of approved public-domain titles can come later.

---

## 4. Design library

### 4.1 Design types

Each design says how its **spines** and its **covers** are handled. The two are chosen separately, so any combination works.

| Part | Options |
|---|---|
| **Spines** | **Continuous**: one image runs across all spines side by side · **Same on every book** · **Different per book** |
| **Covers** (front and back) | **Continuous with the spine image**: each book's covers are cut from the same image, centred on its spine · **Same on every book** · **Different per book** |

Common combinations:

| Name in the library | Spines | Covers |
|---|---|---|
| Continuous | Continuous | Continuous with spine image |
| Spine and Cover | Continuous or same | Same on every book |
| **Collection** | **Continuous** | **Different per book** |
| Collection (fully individual) | Different per book | Different per book |
| Repeating | Same on every book | Same on every book |

When covers are **different per book**, the design has a set number of books, or its book artwork repeats in order when there are more books (the admin picks which).

### 4.2 Admin design authoring

- **Required:** title (up to 100 characters), the spine and cover modes, and every artwork file those modes need. For example, a Collection needs one wide spine image plus front and back art for each book.
- **Optional:** tags (up to 20), listing photos (one main plus extras).
- **Feature toggles** for each design decide which customer options appear: large title, custom spine text, auto book titles, numbers or Roman numerals, spine wrap allowed, full cover allowed.
- **Default cover colour** for spine wraps (the customer can change it).
- **Draft or Published.** Publishing is blocked until every required file is uploaded.
- Uploaded images are checked for resolution when they're added.

### 4.3 Customer uploads

Customers can **upload their own artwork** (JPG or PNG). An upload is treated as a **Continuous** design: one image across the spines and the covers. The same rules apply as for library designs.

---

## 5. The designer

### 5.1 Entering books

- Each book has: **ISBN** (optional, 13 digits), **height**, **spine width** and **cover width**.
- **Units:** a toggle for **mm / in** (no cm). Everything is stored in mm internally.
  - mm is the default and is labelled "recommended".
  - **To use inches, the customer must tick a box:** *"I understand inches are not a precise unit for book covers. Small rounding errors can make my covers fit badly, and I accept that risk."* The tick is saved as an agreement (§2.1).
- Books can be **added, removed and reordered**. At least one book is always kept.
- **Collapse all / Expand all:** each book can shrink to one row (book number, its sizes, any spine text) with a **+** to open it again, so long sets are easy to scroll.
- When the spine text is "my own text for each book", the text box for each spine sits in that book's card.
- **There's no fixed maximum number of books.** For continuous designs the practical limit is artwork quality, because more books stretch the image further (see §5.4).
- **Help with measuring:**
  - a visual diagram next to the inputs showing where height, spine and cover width are measured
  - short tips
  - the owner's **how-to-measure video**
- Validation problems appear **inline with a plain explanation**. Inputs are never silently blocked or changed.

### 5.2 ISBN lookup

- When a valid ISBN is entered, look up the **title** and any **dimensions** from free book databases (Open Library, then Google Books).
  - The title fills the "auto book title" spine text.
  - Any dimensions found are offered as a **suggestion the customer must confirm**. They're never applied silently.
  - If the lookup fails, leave the fields blank with no error.
- **Community sizes:** every confirmed order records the ISBN and the measurements used.
  - Once one ISBN has **enough consistent submissions**, Flyleaf suggests that size to the next customer.
  - The default threshold is at least 5 submissions within ±1 mm; the admin can change it.
  - Until the threshold is reached, nothing is suggested.

### 5.3 Artwork placement

- **Drag and pinch directly on the preview** to move and zoom. Mouse wheel or trackpad zooms on desktop. A **Recenter** button resets the position.
- This applies to every continuous image (customer uploads, continuous spines and continuous covers). For library artwork that is per book or the same on every book, the admin's placement is used. Customers can't move it in this version.
- Movement and zoom are **clamped** so the artwork always covers the required area:
  - at least **2 mm above** the tallest book
  - lined up with the bottom of the books
  - at least **2 cm past both outer spines** for spine wraps, or past the outer cover edges for full covers
- When books are added, the artwork **quietly zooms out** just enough to keep covering the required area.
- **How the books are shown:** **Standing on a shelf** (side by side) or **Stacked in a pile** (lying flat, spines facing out, book 1 at the bottom, each book's top to the left). Choosing Stacked switches the product to **Spine wrap** automatically; the customer can switch back to Full cover. A stacked pile can be lined up **left, centre or right** (by the books' tops, centres or bottoms). The artwork is placed on whichever view the customer chose, so the choice changes what prints on each book.
- **Gap between spines:** an **admin setting** (default **2 mm**). It's always drawn in the preview. Customers can't change it.

### 5.4 Artwork quality and size checks

- **Low resolution:** if any artwork would print below **300 DPI** at its final size:
  - show a warning
  - the customer **must tick "I understand this may print blurry"** before they can order
  - recalculate whenever books or zoom change
- **Too small for full covers:** if a continuous image can't cover every cover, offer to **switch to Spine wrap**. If the customer says no, go back to the last placement that did cover everything.

### 5.5 Text

All text styles share one **font list** (about 10 curated, print-tested fonts) and one **colour picker**.

| Text | Rules |
|---|---|
| **Large title** | One title across all spines, **up to 500 characters**. Must stay inside the combined spine area and within the shortest book's height. |
| **Custom spine text** | Free text on each spine |
| **Auto book titles** | From the ISBN lookup, one per spine |
| **Numbers / Roman numerals** | 1, 2, 3… or I, II, III… on each spine |

- The **large title always reads level** on screen, standing or stacked. When stacked it must fit within the band every book shares (the shortest book's length).
- **Small spine text direction:** *across the spine* (upright on a standing book; **the default for new designs**), *reads top to bottom* (the usual English spine; level when stacked), or *reads bottom to top*.
- **Wrapping:** the large title wraps onto as many lines as it needs to fit across the spines (the customer can also press Enter for a new line). Spine text wraps onto **up to 3 lines** in any direction: across the spine it wraps at the spine's width (lines stack up the book); along the spine it wraps at the book's length (lines sit side by side across the spine).
- **Alignment:** the title has two settings: **text alignment** (how its lines line up with each other: left, centre, right) and **place on the books** (left end, middle or right end of the row; bottom, middle or top of a pile). Lines of spine text written across the spine can also line up left, centre or right.
- **Text past the spine:** on the print sheets, text that runs past a spine (like the title across the set) carries on **2 cm onto the back and front covers**, the same as a spine wrap, for both products. Each book's own spine text stays on its spine.
- **Spine text lining up:** every spine's text block lines up with the others on one shared line, by their **tops, middles or bottoms**, and a **position slider** slides that line up and down the spines (as far as the longest block allows, staying inside the shortest book).
- **Text border** (on by default, a checkbox, with its own **colour picker**): a fine line running the height of each book, just inside where the text area ends (2 cm onto each cover).
- **Print settings sit just above the print preview:** what gets printed (Full cover / Spine wrap), the cover colour (spine wrap), and the text border, so customers see the effect as they change them. Uploading artwork stays in step 1 at the top.
- On the design screen the text controls sit in a **slim bar just above the preview**: font (a drop-down showing each font in its own typeface), colour, title, and spine text, with a **Text settings** drop-down for sizes, position, direction and alignment.
- Spine text automatically fits each spine's width and stays within the shortest book's height.
- When the books, font or layout change and leave less room, text **shrinks itself to fit** (with a short note) and grows back to the chosen size when there's room again. Typing more text works the same way: long words, or text that would need more than 3 lines on a spine, shrink the text. Only text that can't fit even at the smallest size is **blocked, with the reason**. Text is never cut off silently.
- The admin's toggles for each design decide which of these options appear.

### 5.6 Previews

1. **Flat editing view:** all spines side by side, with see-through outlines, the gaps, green fold lines and the **SAMPLE** watermark. Artwork that won't print is shown lightly greyed out.
2. **Shelf mockup:** a realistic "on the shelf" picture of the finished set.
3. **Print sheet preview:** each sheet exactly as it will print, watermarked **SAMPLE**, shown below the designer: back cover, spine and front cover, up-and-down fold marks in the top and bottom margins, drawn under the picture so they never show on top of it (no sideways marks, so nothing green shows if the sheet is trimmed to the book's height), and the order label in the top margin, never on the cover. On full covers the picture runs off the paper's left and right edges and stops exactly at the bottom of the book and **2 mm past its top** (wiggle room when gluing; the admin's "Picture past the top of each book" setting), leaving a white strip above and below for the fold marks and label. Spine wraps follow the same top and bottom; paper it doesn't reach stays white. Text carries on 2 cm past the spine onto each cover and no further. The optional text border runs the full length of the picture, and the title is cut off exactly at the middle of the border line, with the border on top. This is the proof the customer approves at checkout.

### 5.7 Saving

- A manual **"Save my design"** button. Saved designs need a name the customer enters.
- Warn the customer if they try to leave with unsaved changes. (Automatic saving can come later.)
- **Reorder** opens a saved design for editing. If the library design has changed since then, tell the customer and start a fresh order with the new version.

### 5.8 First-time help

- 3–4 short **tooltips** on the first visit (books → artwork → text → order). They can be skipped and never show again once dismissed.

---

## 6. Print output

- **Paper sizes:** the admin keeps a list of sizes (name, width, height, price per sheet). For each book the app picks the **smallest size it fits on**.
  - If a book doesn't fit the largest size, explain that before checkout.
  - Paper stock: **28 lb colour**.
- **One cover per sheet.**
- Each sheet shows:
  - the cover centred, with **green fold lines** at the spine and cover edges
  - the picture continues to the sheet edge; any paper it doesn't reach stays white
  - the **order number and book number** in the top-left corner
  - the ISBN or book label, if there is one
- **Proofs and production files are drawn by the same code** as the on-screen print preview, so what customers approve is what prints.
- Proofs say **SAMPLE**. Production files and paid PDFs don't.
- Output is vector wherever possible: text as real text with embedded fonts, and the artwork embedded at full resolution.

---

## 7. Pricing (CAD)

```
Printed order = base fee + packaging fee + (sheets × print price for each sheet's size) + shipping
PDF order     = base fee + (sheets × digital price for each sheet's size)   ← only when PDFs are turned on
(Later, with outside sellers: + seller base fee + sheets × seller sheet fee)
```

- The admin sets: base fee, packaging fee, a print and digital price for **each paper size**, and a shipping fee **for each country**, plus an optional "everywhere else" fee.
- **Every price shown anywhere comes from this one formula.**
- A placed order **keeps the prices it was charged**, even if the admin changes prices later.
- **No refunds** for covers made to the customer's own measurements. This is in the terms and in the checkout agreement (§2.1).
- Currency: **CAD only**.
- **Sales tax: none for now.** Flyleaf Frames is under the $30,000 GST/HST small-supplier threshold and not registered, so no tax is added. If sales pass the threshold (or the owner registers), turn on Stripe Tax with the registration number (§12 #9).

---

## 8. Customer emails

Every email is logged on the order (§2.1). Planned emails:

| When | Email |
|---|---|
| Sign-up | Verify your email |
| Order placed | Confirmation, with the approved proof attached, a summary of the measurements and units, the agreements they ticked, and the price breakdown |
| Printing | "Your covers are being printed" |
| Shipped | Tracking number, plus a link to the owner's **folding video** |
| Delivered (or a few days after shipping) | "Did everything fit?" check-in with the folding video again and a way to reply |
| PDF order (if turned on) | Download link plus the folding video |

Customers can reply to any email, and replies reach the owner.

---

## 9. Admin area

- **Production queue:** new orders, then printing, packed, shipped (with tracking). Download a single print file or a batch.
- **Designs:** create and edit library designs (§4.2), plus simple stats (views, saves, orders, revenue) by today, week, month, year or all time.
- **Settings:**
  - **Offer PDF downloads (on/off, default off)**
  - paper sizes and prices
  - base and packaging fees
  - shipping fee per country, and an optional fee for everywhere else
  - spine gap
  - spine-wrap allowance (2 cm)
  - clearances
  - DPI warning level
  - community-size threshold
  - the font list
  - the measuring and folding video links
- **Customers and orders:** search and view orders, see the email log and agreements, resend emails, download the chargeback evidence pack, and refund through Stripe if the owner chooses.

---

## 10. Technology

| Area | Choice | Why |
|---|---|---|
| App | **Next.js (App Router) + TypeScript + Tailwind** | Same base as v1/v2 |
| Hosting | **Vercel** | Owner already uses it |
| Database, logins, file storage | **Supabase** (Postgres, Auth with email verification, Storage) | Owner already uses it. Row-level security keeps each customer's data private. |
| Payments | **Stripe Checkout** (CAD) with Radar | Secure checkout and fraud tools. Webhooks mark orders as paid. |
| Email | **Resend** (or similar) | Order emails with logging |
| Print files | **pdfkit** on the server, from the shared layout engine (cover fonts bundled from `assets/fonts/cover`) | Accurate to the millimetre. One code path for proofs and production files. |
| ISBN data | Open Library, then Google Books | Free |
| Shipping / fulfilment | **Decide later** (§11) | Admin-set fee per country until then |

### Engineering rules

- **All layout math lives in one place:** a pure TypeScript module (`src/lib/layout/`) with unit tests. This covers spine positions, gaps, clearances, minimum zoom, DPI, text fit, paper choice and price.
  - The designer, the previews and the print files all call it. Screens never calculate layout themselves.
- Everything is stored in **mm**. Converting to inches only happens on screen.
- No secrets in the code or chat. Keys go into the Vercel and Supabase settings screens.
- Each milestone is tested privately before anything public changes.

---

## 11. Data model (first draft)

- `profiles`: user id, name, phone, role (customer / admin / seller-later), email verified
- `settings`: one row with `pdf_enabled` (default false), the gap, clearances, fees, shipping by country, DPI level, community threshold and video links
- `paper_sizes`: name, width_mm, height_mm, print_price, digital_price, active
- `fonts`: name, file, active
- `designs`: title, spine mode, cover mode, book count or repeat rule, status (draft/published), tags, toggles, default cover colour, version, owner (admin now, sellers later)
- `design_assets`: design, role (spine / front / back / listing photo), book index (for per-book art), file, pixel size, placement
- `saved_designs`: owner, name, book count and product (for the list), and the whole design as one JSON document: books (isbn, height_mm, spine_mm, cover_mm, custom text, in order), product, view, uploaded artwork and placement, text settings, cover colour, text border on/off and colour, unit preference, agreements ticked, and a format version (library design version to be added with the library)
- `orders` (built, migration 0004): number (from #1001), owner, email, status (awaiting_payment → needs_review → new → printing → packed → shipped; or declined, cancelled, payment_failed), delivery type, frozen print design, frozen designer state, frozen settings, frozen price, ship country, shipping name/phone/address, Stripe ids, tracking. Files (artwork copy, approved proof) in the private `orders` bucket, one folder per order.
- `order_sheets`: order, book, paper size, print file, proof image
- `order_agreements` (built, migration 0004): order, account, kind (measurements / proof / copyright / terms / lowres / inches), exact wording, time, IP, browser
- `email_log`: order, type, recipient, time sent, delivery status
- `isbn_measurements`: isbn, height/spine/cover in mm, source order. Used for community suggestions.

---

## 12. Decisions from the Q&A, and what's still open

| # | Topic | Decision |
|---|---|---|
| 1 | Large-title limit | **500 characters** |
| 2 | Flaps | **No flaps in this version.** The picture runs to the sheet edge; paper it doesn't reach stays white. |
| 3 | Fold marks on prints | **Green lines** |
| 4 | Paper | **28 lb colour** |
| 5 | Shipping / fulfilment | **Open.** The owner may hand printing and shipping to a print shop. Fee per country until decided. |
| 6 | Refunds for wrong measurements | **No refunds.** Customers agree to this at checkout. |
| 7 | Videos | The **owner records** a how-to-measure video and a how-to-fold video |
| 8 | Copyright and trademarks | **Printed:** only public-domain titles and images the customer owns or that are generic. **Copyrighted titles or images:** PDF download for personal use only. Enforced by a checkout promise, admin approval of every printed order, a protected-names warning, and the terms (§3.3). Get a quick legal check before launch, since even PDFs of protected material carry some risk. |
| 9 | Sales tax (GST/HST) | **None for now:** under the $30,000/year small-supplier threshold, not registered. Watch the total over any four quarters in a row; once it passes $30,000, register and turn on Stripe Tax. |
| 10 | Stripe products | **Payments (Checkout + webhook) only.** Invoicing: send one-offs from the Stripe dashboard. Connect: only when outside sellers arrive. Identity: not used. |
