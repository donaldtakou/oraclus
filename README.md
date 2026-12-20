# ORACLYS

ORACLYS is a mobile-first mining equipment investment platform built with React, TypeScript, Vite, Tailwind CSS and Supabase.

## Current application

- Phone registration and sign-in with country-specific number validation.
- Mobile Money deposits and withdrawals through SasPay for new operations, with provider-side checkout and payout status checks.
- Investment plans, daily returns, gift codes, team referrals, tasks and administration.
- A public **Marché crypto** page at `/market` with Binance Spot data for eight USDT pairs. It shows 24-hour statistics and interactive charts from one hour to 30 days. If the live stream drops, the page switches to periodic HTTP updates and flags stale prices.
- A paper-trading robot using one-minute EMA 5/13 crossovers for BTC, ETH, BNB and SOL. Positions and results last until the user leaves the page. The simulator cannot send orders or modify balances.
- Robot exercises require a separate test wallet. Administrators can credit this fictional balance from the user list; robot purchases debit it and validated daily exercises return fictional rewards to it. PostgreSQL records and audits these test-only transactions separately from real balances, deposits and withdrawals.
- Eight free scenarios in /plans. A manual daily launch analyses the previous closed UTC session for each active scenario. Each new exercise divides the nominal amount into 29 sessions in non-redeemable points, independent of price moves. The cumulative score rounds down to whole points and reaches exactly the target on the 29th distinct validated UTC day. Incomplete older runs retain their validated dates and use the new scale. Already completed 20-day runs keep their original scores. There is no calendar deadline. Missed days cannot be replayed and holiday points never count toward the target. Historical sessions remain readable, including those beyond the cap. A new run requires explicit activation on a later UTC day. These exercises have no link to equipment purchases or providers.
- Optional Christmas quiz in /tasks from 1 through 25 December UTC. Completing 5–10 questions awards 100–300 non-redeemable points once per day. Quiz and robot progress stay in that browser and are scoped to the current account or visitor. The client no longer calls the legacy monetary quiz RPC. Historical rewards remain visible in earnings.
- Seasonal gift-code messaging links to the existing gift-code flow. A visual promotion does not credit a balance; only a valid gift code can do that.

Phone signup uses the versioned plans in `src/lib/registration-phone-plans.json` (CM, BJ, BF, CI, ML, NE, SN and TG). Account access is independent of the payment service. The signup form lists countries whose public phone example passes the server check. A failed example never authorizes a new signup for that country. Existing sign-in does not call the phone-plan RPC or the payment service. Signup validates the number locally and calls `registration_phone_is_valid` before creating an Auth identity. This RPC checks format only. Apply migrations in order through `0009_registration_phone_preflight.sql` to keep it aligned with the Auth and profile triggers.

Creating an account never authorizes a payment. Mobile Money availability depends on the merchant routes in `supabase/functions/_shared/payment-rules.ts` and live provider coverage. The admin dashboard shows the configured networks and dispatch pause. A pause keeps existing payments reconcilable. Legacy accounts in CG, CD, GA, GN and TD retain their sign-in and history. New payments to those countries are blocked.

Historical payments remain tied to their original provider for reconciliation. The deployed `pawapay-*` function names remain as compatibility routes, but new deposits and withdrawals use SasPay. New mining-robot and plan prices were not changed; buying them from an existing ORACLYS balance remains an internal ledger operation.

## Local development

Use Node.js 22.18+ (native TypeScript imports for the read-only diagnostic) and npm.

```sh
npm ci
```

Copy `.env.example` to `.env.local`, then set the Supabase project URL and publishable key for the environment you intend to use. The public market page and paper-trading simulator do not require an account. The development server uses a read-only visual preview if the public key is missing. Configure both public variables on the deployment host before building. Login, balances, mining-plan purchases and payment flows require a working Supabase project.

```sh
npm run dev
npm run check:supabase
npm run build
npm run lint
npm test
```

Production builds require both public variables. Keep `.env.local` untracked and configure the same values on the deployment host. Use `npm run build:dev` for a preview without credentials.

`npm run check:supabase` compares the production URL to `supabase/config.toml` and uses the project's publishable key to check Auth, REST fields, registration examples and payment availability. It does not sign up users or send payments. Add `-- --strict` to fail on missing SasPay fields, registration discrepancies or unavailable coverage. Use `npm run check:supabase -- --payments-only --strict` to limit the check to payment routes, withdrawal estimate fields and network availability. The route check uses HTTP OPTIONS. A successful preflight does not establish that a deposit or withdrawal can settle.

The dependency lockfile is `package-lock.json`. Server-side payment functions also require their Supabase and provider secrets. Never put those secrets in a `VITE_` variable.

## SasPay production setup

Apply migrations in order through `drizzle/migrations/0008_saspay_registration_and_settlement.sql` before deploying the payment functions. Verify that the existing `request_withdrawal` security-definer RPC inserts pending withdrawals with the default provider. Set these Supabase Edge Function secrets from the SasPay dashboard and your deployed site URL; use the rotated keys, not credentials shared in chat:

```sh
supabase secrets set SASPAY_ENV=production SASPAY_PAYIN_API_KEY=<rotated-payin-key> SASPAY_PAYOUT_API_KEY=<rotated-payout-key> SASPAY_WEBHOOK_SIGNING_SECRET=<webhook-signing-secret> ORACLYS_PUBLIC_URL=https://your-production-domain.example
```

Deploy `saspay-deposit`, `saspay-payout-quote` and `saspay-webhook`, then redeploy the `pawapay-*` compatibility functions, `withdrawal-auto`, `withdrawal-auto-retry` and `withdrawal-rtp-triage`. Configure the webhook URL as `https://<project-ref>.supabase.co/functions/v1/saspay-webhook`. SasPay requires the payout Edge Function's outbound IP to be allowlisted; configure that in the merchant dashboard. Confirm the merchant fee settings allow the API's `DEDUCTED` mode. No live payment or payout is performed during local builds.

## Database changes

SQL changes are stored as versioned scripts in `drizzle/migrations`; the application database is Supabase, not a Drizzle-managed database. These are incremental changes against the existing Supabase schema; this repository does not include a complete database bootstrap. Run `drizzle/migrations/0010_robot_test_wallet.sql` in the Supabase SQL Editor after the earlier migrations before enabling robot test-wallet purchases. Review the target project and migration contents before applying them. The robot test wallet is not withdrawable and does not change the real account balance.

## Main routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Landing page |
| `/market` | Public | Live crypto market data and paper-trading simulator |
| `/auth` | Public | Sign-in and registration |
| `/dashboard` | Signed in | Account overview |
| `/plans` | Public | Free educational scenarios |
| `/equipements` | Signed in | Existing equipment catalogue |
| `/tasks?mode=demo`, `/investments?mode=demo` | Public | Browser-only exercises and history |
| `/investments` | Signed in | Active and completed investments |
| `/deposit` | Signed in | Mobile Money deposit |
| `/withdraw` | Signed in | Mobile Money withdrawal |
| `/tasks` | Signed in | Daily robot exercises, Christmas quiz and reading status |
| `/admin` | Admin | Operations console |
