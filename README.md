# SplitMate

A premium dark, responsive expense sharing prototype for one friend group. Built with Next.js App Router, TypeScript, Tailwind CSS, and a deterministic client-side ledger.

## Run locally

```bash
pnpm install
pnpm dev
```

The demo stores its seeded and edited workspace in browser local storage. Use a fresh browser profile or clear the `splitmate-demo-v2` local storage key to restore the seed data.

Receipt OCR is available for image files and the first page of PDFs. Tesseract.js, its English language model, and PDF.js load from their pinned CDNs on first use. OCR runs in the browser; review and correct the extracted items, date, venue, tax, and discount before saving. Receipt files are not uploaded or shared by this demo.

## Deploy to Vercel

After extracting the ZIP, open a terminal in the project folder and run:

```bash
pnpm install
pnpm build
pnpm dlx vercel
```

The first Vercel command signs you in and links or creates a project, then returns a preview URL. Review the preview before publishing. To publish to production, run `pnpm dlx vercel --prod` from the same folder. Vercel detects Next.js and the included `pnpm-lock.yaml` selects pnpm. No environment variables are required for this demo.

Alternatively, push the extracted source to GitHub, choose **Add New → Project** in Vercel, and import that repository. Vercel can then build previews for changes and production deployments from the connected branch.

This deploy is only the client-side demo. It has no shared database or sign-in, so friends using the deployed URL will each have their own browser-local copy. Connect authentication, a shared database, and access controls before entering real group expenses.

## Prototype behavior

- Overview shows the signed-in demo member's net balance and per-friend balances.
- Outings supports search, filtering, item shares, payer details, and per-member allocations.
- Add outing supports participants, item assignment, multiple payers, tax percentages, fixed discounts, and proportional paise allocation with largest-remainder rounding.
- Balances shows pairwise open amounts and a settlement history. Settlement entries can be partial and are recorded as separate ledger events.
- Members and Activity show the shared group roster and a chronological activity feed.
- Data is demo-only. Authentication, invite enforcement, a shared database, receipt upload/storage, and server-side audit records are not connected.

## Data model direction

`src/lib/model.ts` keeps users, memberships, outings, item participants, paise-denominated amounts, payer payments, and settlements separate. For a Supabase/Postgres implementation, map these to `profiles`, `groups`, `memberships`, `outings`, `receipts`, `expense_items`, `item_participants`, `payments`, `allocations`, `settlements`, and append-only `activity_events`. Add `group_id`, actor IDs, timestamps, and revision IDs to financial records. Use authenticated group membership policies for all reads and writes; public invite links should grant membership after sign-in, never make financial data public. Store receipts in private object storage and persist OCR output as an editable extraction draft with confidence metadata.

All monetary values in the client model are integer paise. Item splits and tax/discount allocations reconcile to their source amount. The browser prototype is useful for review and interaction design, not for real financial records or access control.
