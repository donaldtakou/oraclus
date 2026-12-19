# Architecture rules
- Gate all new withdrawal dispatch on the protected maintenance setting, fail closed on lookup errors, and enforce transitions in PostgreSQL so older clients cannot bypass a pause; keep already-issued payment reconciliation active.
- Validate new phone registrations with `registration-phone.ts` and its versioned country-plan data; leave legacy sign-in and existing transaction rules unchanged to avoid locking accounts out.
- Use libphonenumber-js/max for mobile parsing and national-plan checks, with explicit overrides excluding retired Gabon formats; prefixes validate format, never existence or the current carrier after portability.
- Mirror registration patterns in a public SQL validator and auth/profile insert triggers so bypassing the registration page cannot create an invalid phone-backed account; keep SQL parity covered by tests when updating plans.
- Normalize payout numbers through `_shared/payment-phone.ts` in every payout path; preserve significant national zeros and keep payment formatting separate from registration rules.
- Read non-2xx payment function response bodies through `payment-error.ts` so validation failures are not hidden behind generic errors.
- Keep the sports-betting demo (`/paris-demo`, `betting-demo.ts`) on fictitious points only, isolated from balances, deposits and withdrawals; real money requires a licence first.
- Track unspent gift-code funds in protected `profiles.gift_balance`, consume them first in equipment purchases and exclude only that remainder from withdrawals; historical redemptions must never permanently lock later earnings.
- Centralize administrative credit eligibility and promoter assignment in audited PostgreSQL RPCs; referral processing must use the locked completed deposit's actual owner and amount, never caller-supplied financial values.
- Resolve the PawaPay environment only via `_shared/pawapay-env.ts` for already-bound legacy transactions; resolve SasPay only through `_shared/saspay-env.ts`.
- Brand visuals come only from tokens in `src/index.css` (red/white/black) and the original ORACLYS emblem; never reuse third-party trademarks or logos.
- Use real licensed photographs (Unsplash License, credited in `src/lib/photos.ts` and the landing footer) bundled as files in `src/assets` (asset pointers broke on the external Vercel host); no AI-generated or abstract decorative imagery, per owner directive.
- Light warm-gold theme only (cream background, dark lead cards, red accent) per owner: pure white too white, black too dark.
- Design system is editorial and flat: small radii (`--radius` 0.375rem), no glows or decorative gradients, no hexagon chips; functional screens have plain backgrounds (`PageBackground` renders no image).
- `/tasks` is the daily-tasks hub (quiz + news reading status); new reward tasks get listed there rather than a separate route.
- Centralize payment dispatch and status checks in `_shared/payment-service.ts`; keep compatibility endpoint names so older deployed clients remain supported. Bind each transaction to its original provider and use `settle_provider_payment` for atomic credit, commissions and refunds.
- Define provider country/operator/currency coverage and pay-in/pay-out restrictions in `_shared/payment-rules.ts`; use international payment numbers so national zeros and cross-country routing remain correct.
- Keep payment pre-authorisation requirements in the pure payment rules; forward SMS codes only to the provider, never store them, and use a fresh deposit key only after a confirmed refusal to avoid duplicate charges.
- `process-daily-returns` requires the cron secret and runs hourly via managed schedule; each investment is credited once per ~24 h of its own last credit.
- `pawapay-reconcile` requires the cron secret and checks pending payments oldest-checked-first without an age cutoff; signed provider callbacks use the same status verification, preventing duplicate settlement.

- Server payment tests dynamically import Deno handlers with test-only SDK aliases, so native server globals do not enter the browser typecheck graph.
- Signup countries and SQL phone-plan validation are versioned together. New SasPay money movement is limited to enabled XAF/XOF routes in CM, BJ, BF, CI, ML, NE, SN and TG; unsupported countries/currencies stay blocked. Chad and both Congos may be account countries, but do not dispatch without a documented route and ledger-compatible currency. Signup pre-selects by device time zone then browser language (no IP lookup).
- SasPay is the provider for new deposits and withdrawals. Fetch payout pricing server-side and fail closed unless the selected route and amount have `DEDUCTED` fees; show the provider fee before confirmation. Keep old provider code only for status/reconciliation of rows already bound to that provider.

- Let Radix dialogs own scroll locking exclusively; competing body overflow effects can leave mobile pages locked after dismissal.
- Lazy-load route pages and reset document scroll on pathname changes so mobile users avoid downloading unrelated screens and start each page at its top.
- Wrap lazy routes in a pathname-keyed error boundary with manual reload recovery; failed module downloads must not blank the app or automatically replay payment actions.
