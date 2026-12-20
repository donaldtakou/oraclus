import { AlertCircle } from 'lucide-react';
import { ROBOT_NOTICE } from '@/lib/robot-cycle';
import { CHRISTMAS_GIFT_NOTICE, FUNDING_NOTICE, REFERRAL_NOTICE, WITHDRAWAL_BUDGET_NOTICE, WITHDRAWAL_TERMS } from '@/lib/userLevels';

const topics = [
  ['Frais et montant minimum', WITHDRAWAL_TERMS],
  ['Budget et délais de retrait', WITHDRAWAL_BUDGET_NOTICE],
  ['Parrainage', REFERRAL_NOTICE],
  ['Robots et points', ROBOT_NOTICE],
  ['Cadeaux de Noël', CHRISTMAS_GIFT_NOTICE],
];

export default function DepositNotice() {
  return (
    <section id="deposit-terms" tabIndex={-1} aria-labelledby="deposit-terms-title"
      className="scroll-mt-20 rounded-md border border-border bg-card p-4 text-sm leading-relaxed sm:p-6">
      <h2 id="deposit-terms-title" className="flex items-center gap-2 font-display text-lg font-semibold">
        <AlertCircle aria-hidden size={20} className="shrink-0 text-accent" />Avant tout dépôt
      </h2>
      <p id="deposit-funding" className="mt-3 max-w-3xl border-l-2 border-primary pl-3">{FUNDING_NOTICE}</p>
      <dl className="mt-5 divide-y divide-border border-t border-border">
        {topics.map(([title, explanation]) => (
          <div key={title} className="grid gap-1 py-3 last:pb-0 sm:grid-cols-[12rem_1fr] sm:gap-6">
            <dt className="font-semibold">{title}</dt>
            <dd className="max-w-3xl text-muted-foreground">{explanation}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
