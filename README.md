# Mizan

Accounting, stock, POS and WPS payroll for UAE small businesses.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Every page sits behind the login (checked on the server in `src/proxy.ts`). There is one account per
installation, no sign-up and no password reset:

| | Default (local) |
|---|---|
| Email | `admin@erp.test` |
| Password | `admin123` |

With `NEXT_PUBLIC_MIZAN_DEMO=true` (set in `.env.local`) the first login loads the demo company
*Al Waha Building Supplies*. Without it, the client starts with empty books.

```bash
npm run build && npm start              # production build
npx tsx scripts/check-books.ts          # checks the demo books balance (TB, BS, stock, VAT)
```

## What's in it

| Area | Screens |
|---|---|
| Sales | Tax invoices (TRN, place of supply, amount in words, print/PDF, WhatsApp), quotations → invoice, credit notes, POS counter (barcode, cash/card/split, 80 mm receipt), customers with statements |
| Purchases | Supplier bills to stock or expense accounts, suppliers with statements |
| Money | Receipts and payments with invoice allocation, cheques, bank and cash accounts, transfers |
| Stock & books | Items with weighted-average cost and movements, journals, chart of accounts, ledgers |
| People | Employees with document expiry tracking, monthly payroll, WPS SIF file, payslips, gratuity (UAE Labour Law) |
| Reports | P&L, balance sheet, trial balance, VAT 201 by emirate, AR/AP aging, sales by customer/item, stock summary, day book, all exportable to Excel |
| Admin | Multiple companies per login, company settings, JSON backup and restore, Ctrl+K search |

## How the data works

The ledger is never stored. Every journal line is worked out from source documents in
`src/lib/ledger.ts`, so the reports can't drift from the invoices.

Right now everything is saved in the browser (`localStorage`, key `mizan:v1`). That's fine for demos but
not for a paying customer: one browser, one user, nothing backed up.

## Connecting Supabase (next step)

1. Create a **new** Supabase project for Mizan.
2. In its SQL editor, run `supabase/schema.sql`. This creates the companies, roles (owner, accountant,
   sales, cashier, hr, viewer), one table per record type and row-level security, so each customer only
   sees their own companies.
3. Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` to `.env.local` and to Vercel.
4. Swap the store's persistence (`src/lib/store.ts`) for Supabase reads and writes, and the login page for
   Supabase Auth. The tables mirror the store's collections one to one.

## One company per installation

Each client gets their own deployment, set up with these environment variables in Vercel:

| Variable | What it does |
|---|---|
| `MIZAN_ADMIN_EMAIL` / `MIZAN_ADMIN_PASSWORD` | The client's login. Change these for every client. |
| `MIZAN_SESSION_SECRET` | Long random string used to sign the login cookie. Different for every client. |
| `NEXT_PUBLIC_MIZAN_LICENSED_TO` | Client's legal name. Locked in Settings and on every printed document, and shown as "Licensed to …". |
| `NEXT_PUBLIC_MIZAN_DEMO` | `true` only on your own demo deployment. |

Keep the GitHub repo private and host every client yourself: clients get a link and a login, never the
code. That is what stops someone reselling it.

## Deploy

Push to GitHub, import the repo in Vercel and deploy with the default Next.js settings.
