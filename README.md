# OwnShop

Business management for shopkeepers — billing, inventory, purchases, customers & suppliers, udhaar (credit), expenses and profit & loss — in one mobile-first web app.

The app does five jobs: **Bill** (fast billing, WhatsApp and print, Cash / UPI / Card / Udhaar), **Udhaar** (who owes what, take payment, WhatsApp reminders with a pay-by-UPI page), **Items** (stock that counts itself, low-stock alerts), **Stock in** (purchases) and **Home** (today's sales, how they were paid, profit, expenses).

- **Phones** get an app-like UI: a floating bottom bar (Home · Items · **Bill** · Udhaar · More), large titles, full-screen billing with a sticky checkout bar, bottom sheets, one-hand actions.
- **Tablets** (≥ 768px) get a side icon rail; **laptops/desktops** (≥ 1024px) get the full sidebar, data tables, multi-column dashboards and a two-pane POS (product grid + live cart, barcode-scanner friendly, `F2` new bill, `Ctrl+Enter` save).

## Stack

Next.js 16 (App Router, Server Actions) · TypeScript · Tailwind CSS 4 · PostgreSQL via Prisma 7 (`@prisma/adapter-pg`) · Zod · built-in auth (bcrypt + hashed DB sessions, httpOnly cookie) · Vitest.

## Getting started

```bash
npm install
npm run db:dev        # local Postgres via `prisma dev` (or set DATABASE_URL to any Postgres)
npm run db:migrate    # apply migrations
npm run db:seed       # optional: demo shop with ~45 days of data
npm run dev
```

Open http://localhost:3000 and create an account, or log in with the demo owner — its phone number and password are defined at the top of [`prisma/seed.ts`](prisma/seed.ts) and printed when the seed runs.

`.env` needs `DATABASE_URL` (and `SHADOW_DATABASE_URL` for `prisma migrate dev`). In production run `npm run db:deploy` then `npm run build && npm start`.

Optional settings:

| Variable | What it does |
| --- | --- |
| `APP_URL` | Public address, e.g. `https://app.ownshop.in`. Used in links customers open (WhatsApp invoices, pay pages). Without it the link uses the address the app was opened on. |
| `MSG91_AUTH_KEY`, `MSG91_TEMPLATE_ID`, `MSG91_OTP_VAR` | SMS for "Forgot password" codes (MSG91 Flow API, DLT-approved template; `MSG91_OTP_VAR` defaults to `otp`). |
| `SMS_PROVIDER=log` | Print reset codes in the server log instead of sending SMS (for testing a production build). In development this is the default. |
| `ADMIN_SETUP_KEY` | A secret (8+ characters) needed once to create the first admin account at `/admin/setup`. Keep it private. |
| `PLATFORM_UPI_ID` | Your UPI ID where shop owners pay for their plan (QR + "Pay in UPI app" on `/plan`). |
| `PLATFORM_NAME` | Name shown on the plan payment, default `OwnShop`. |
| `PLATFORM_PHONE` | Optional phone shown on `/plan` when no UPI ID is set. |

Fonts (Geist, Anek Latin) and the UPI QR code come from npm packages, so builds need no outside downloads.

| Script | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` · `lint` · `test` | tsc, ESLint, Vitest |
| `npm run db:dev` | start the local Prisma Postgres server |
| `npm run db:migrate` · `db:deploy` · `db:seed` | migrations and demo data |
| `npm run reset-password -- <mobile>` | support tool: give a locked-out owner a temporary password |

## How it works

- **Switched-off features.** `src/lib/features.ts` hides suppliers, activity log, profit report, several shops, expiry dates and categories. The code and data stay; flip a flag to bring a screen back. Old links to hidden screens go to Home.
- **GST only when registered.** GST rate, HSN and the GST split show only when the shop has a GSTIN in Settings; without one, every line is 0% GST (enforced on the server too).
- **Login safety.** 5 wrong passwords in 15 minutes lock that number (20 per IP). "Forgot password?" sends a 6-digit SMS code; a reset logs the user out everywhere.
- **Pay page.** Every customer has an unguessable `/c/<token>` page (balance, recent bills, UPI QR and a "Pay with UPI app" button); reminders link to it. Unpaid invoices print a UPI QR for the amount due.
- **Multi-shop ready.** Every record carries `shopId`; users join shops through `ShopMember` with a role (`OWNER`, `MANAGER`, `CASHIER`, `STAFF`). The active shop lives on the session; the shop switcher and "Add another shop" already work. Permissions are checked in every server action (`requireShop(permission)` in `src/lib/auth.ts`).
- **Money** is `Decimal(14,2)` in the database and rounded to paise in code; quantities are `Decimal(14,3)` so loose goods (kg, L) work.
- **Billing math** (`src/lib/calc.ts`) is shared by the billing screen and the server; the server always recomputes. Bill discounts are spread across lines before GST; prices can be tax-exclusive or tax-inclusive per shop; totals round to the rupee.
- **Stock** only changes through `moveStock()` which writes a `StockMovement` ledger row (sale, purchase, return, adjustment, damaged, expired). Purchases update a weighted-average cost; each sale line snapshots its cost for COGS.
- **Udhaar.** A party's balance is `opening + Σ bills − Σ payments`. Per-bill paid/due is rebuilt by `reallocateCustomer/Supplier()` after every change: payments taken on a bill count first, other payments clear the opening balance and then the oldest bills (FIFO), overpayments become an advance.
- **Days** are computed in the shop's timezone (default `Asia/Kolkata`), so "today" is the shop's today regardless of server timezone.
- **Invoices** have a public, unguessable link (`/i/<token>`) for WhatsApp sharing and a print/PDF view; with a GSTIN they print as Tax Invoices with a CGST/SGST split, HSN and amount in words. On phones each item is a two-line block so nothing runs off the screen.
- **Money on screen** shows paise only when they are not zero (₹1,134, ₹98.50); invoices always print two decimals.

## Logging in with a Shop ID

- Owners log in with a **Shop ID + password**, not the mobile number. They choose the Shop ID at signup (checked live: free / taken / wrong format).
- Rules (`src/lib/loginId.ts`): 3–30 characters, small letters, numbers and `. _ -`, starts with a letter. Stored lowercase, unique across OwnShop. A few names like `admin` are reserved.
- The mobile number stays on the account for password reset by SMS and for support calls.
- Owners see their Shop ID on **More** and can change it in **Settings** (needs their password).
- Accounts made before this change got an ID from their shop name (e.g. "Sharma General Store" → `sharmageneralstore`). Demo login: `sharmageneralstore` / `demo-shop-2026`.

## Set up by type of business

The business type picked at signup (or changed in Settings) sets the app up for that kind of shop. Profiles live in `src/lib/business.ts`:

- **Units** (first one is the default): clothing `pcs, pair, set, m`; pharmacy `strip, tablet, bottle…`; restaurant `plate, glass, cup…`; hardware `pcs, kg, L, ft, m, box, bag…`.
- **Item details**: clothing gets size and colour (shown on bills as "Cotton kurti (M, Red)"); pharmacy gets batch no. and expiry; supermarket, bakery and cosmetics get expiry; most retail gets MRP.
- **Categories** created for the shop (Women, Men, Kids, Footwear… / Tablets, Syrups… / Starters, Main course…), with a category filter on the Items page.
- **Default GST** for new items, whether shelf prices include GST, the low-stock level, and the **bill terms** (e.g. clothing: exchange within 7 days).
- **Suggested services** at signup (pharmacy, hardware and wholesale also get Suppliers; a restaurant skips Udhaar).
- **Expense heads** for the trade first (restaurant: Gas cylinder, Vegetables…).
- **Wording**: a restaurant's Items become its **Menu** and dishes are not stock-counted.
- **Home**: an "Expiring soon" list for shops that track expiry; no "Running low" for a restaurant.

Changing the type in Settings adds the new categories and switches the bill terms if they were never edited. Items and bills are never changed.

## Plans & services

- A shop picks its services at signup: Billing, Items & stock, Udhaar, Suppliers, Expenses. Prices and the bundle discount (2 = 10%, 3 = 15%, 4+ = 20% off) live in `src/lib/plans.ts`.
- New shops get 14 days free with every chosen service. After that only paid services open.
- Owners change services and pay on **More → Plan & services** (`/plan`): pick 1/3/6/12 months, pay by UPI, type the UTR and tap "I have paid".
- You open the admin panel at `/admin`, match the UTR in your bank app and tap **Approve**. That turns the plan on until the end date (extends from the current end date when renewing).
- Locked screens send the owner to `/plan`; server actions check the plan as well, so a locked service cannot be used even by calling the action directly.

## Admin panel (`/admin`)

For the OwnShop team only, with its own login (separate from shop owners):

- **First time:** put `ADMIN_SETUP_KEY="any-long-secret"` in `.env`, restart, open `/admin` → create your admin account with that key. The setup page closes for good once an admin exists.
- **Security:** bcrypt passwords (10+ chars, letters and numbers), a separate `os_admin` cookie (httpOnly, SameSite=Strict, only sent to `/admin`, 12-hour sessions stored hashed), lock after 5 wrong tries in 15 minutes, every admin page and action checks the session on the server, every sign-in and change is logged, pages are `noindex`.
- **Overview:** revenue this month / all time, monthly recurring, shops by status, revenue chart, trials and plans ending in 7 days (WhatsApp reminder), new shops.
- **Payments:** approve in one tap or reject with a reason the owner sees; search by shop, phone or UTR.
- **Shops:** search and filter by Paid / Trial / Expired / On hold; each shop shows owner contact, plan and payments (never the shop's bills, items or customers — that is the owner's private data), and lets you give a plan by hand (cash), extend the trial, put the shop on hold, or delete it for ever (type the shop name + your admin password; the owner's login stays).
- **Admins:** add or turn off admins, change your password (signs out other devices). **Activity:** full admin audit log.

## Roadmap

**Phase 1 — core shop loop (done):** shop setup & settings · inventory (categories, SKU/barcode, GST/HSN, low-stock & expiry alerts, stock adjustments incl. damaged/expired, stock history) · sales & billing (discounts, GST, split payments, udhaar, invoices, print/share, cancel with stock reversal) · purchases (auto stock + cost update, new products inline, supplier dues) · customers & suppliers with statements · udhaar overview with WhatsApp reminders · expenses · profit & loss · dashboard · activity log · multi-shop switching.

**Phase 2:** partial sale & purchase returns, bill editing · staff management UI (invite, roles, activity per user) · notification centre (low stock, expiry, dues) · more reports (slow-moving, customer/supplier, GST summary, CSV/PDF export) · logo upload · offline-capable PWA.

**Phase 3:** AI business assistant (ask about sales, profit, stock, customers) · sales trends & demand prediction · reorder recommendations · customer buying patterns · supplier price comparison · combined multi-shop overview.
