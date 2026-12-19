# ORACLYS

ORACLYS is a mobile-first mining equipment investment platform built with React, TypeScript, Vite, Tailwind CSS and Supabase.

## Current application

- Phone registration and sign-in with country-specific number validation.
- Mobile Money deposits and withdrawals through SasPay for new operations, with provider-side checkout and payout status checks.
- Investment plans, daily returns, gift codes, team referrals, tasks and administration.
- A public **Marché crypto** page at `/market` with public Binance Spot prices and one-minute candles for BTC, ETH, BNB and SOL.
- A paper-trading robot using EMA 5/13 crossovers. Orders, positions and P&L are simulated in the browser session; they never change account balances or reach an exchange.
- Mining robots in the plans catalogue, each with its configured price in FCFA. Plan returns remain governed by ORACLYS plan rules and are separate from the trading simulator.
- Seasonal gift-code messaging links to the existing gift-code flow. A visual promotion does not credit a balance; only a valid gift code can do that.

New registrations and Mobile Money payments use the FCFA catalogue in `supabase/functions/_shared/payment-rules.ts` (CM, BJ, BF, CI, ML, NE, SN and TG). Signup offers only countries with both a merchant pay-in route and a payout route priced in `DEDUCTED` mode. The dashboard shows those networks and the current dispatch pause. A pause keeps existing payments reconcilable. Legacy accounts in CG, CD, GA, GN and TD retain their sign-in and history. New payments to those countries are blocked.

Historical payments remain tied to their original provider for reconciliation. The deployed `pawapay-*` function names remain as compatibility routes, but new deposits and withdrawals use SasPay. New mining-robot and plan prices were not changed; buying them from an existing ORACLYS balance remains an internal ledger operation.

## Local development

Use Node.js and npm:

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

`npm run check:supabase` compares the production URL to `supabase/config.toml` and uses the project's publishable key to check Auth, REST fields, registration examples and payment availability. It does not sign up users or send payments. Add `-- --strict` to fail on missing SasPay fields, registration discrepancies or unavailable coverage. The check does not exercise user sessions or settlement.

The dependency lockfile is `package-lock.json`. Server-side payment functions also require their Supabase and provider secrets. Never put those secrets in a `VITE_` variable.

## SasPay production setup

Apply migrations in order through `drizzle/migrations/0008_saspay_registration_and_settlement.sql` before deploying the payment functions. Verify that the existing `request_withdrawal` security-definer RPC inserts pending withdrawals with the default provider. Set these Supabase Edge Function secrets from the SasPay dashboard and your deployed site URL; use the rotated keys, not credentials shared in chat:

```sh
supabase secrets set SASPAY_ENV=production SASPAY_PAYIN_API_KEY=<rotated-payin-key> SASPAY_PAYOUT_API_KEY=<rotated-payout-key> SASPAY_WEBHOOK_SIGNING_SECRET=<webhook-signing-secret> ORACLYS_PUBLIC_URL=https://your-production-domain.example
```

Deploy `saspay-deposit`, `saspay-payout-quote` and `saspay-webhook`, then redeploy the `pawapay-*` compatibility functions, `withdrawal-auto`, `withdrawal-auto-retry` and `withdrawal-rtp-triage`. Configure the webhook URL as `https://<project-ref>.supabase.co/functions/v1/saspay-webhook`. SasPay requires the payout Edge Function's outbound IP to be allowlisted; configure that in the merchant dashboard. Confirm the merchant fee settings allow the API's `DEDUCTED` mode. No live payment or payout is performed during local builds.

## Database changes

SQL changes are stored in `drizzle/migrations`. These are incremental changes against the existing Supabase schema; this repository does not include a complete database bootstrap. Review the target project and migration contents before applying them.

## Main routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Landing page |
| `/market` | Public | Live crypto market data and paper-trading simulator |
| `/auth` | Public | Sign-in and registration |
| `/dashboard` | Signed in | Account overview |
| `/plans` | Signed in | Mining robots and configured prices |
| `/investments` | Signed in | Active and completed investments |
| `/deposit` | Signed in | Mobile Money deposit |
| `/withdraw` | Signed in | Mobile Money withdrawal |
| `/tasks` | Signed in | Daily quiz and news tasks |
| `/admin` | Admin | Operations console |
