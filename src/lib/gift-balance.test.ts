import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

// Integration regressions against the actual PostgreSQL functions. Every fixture
// is transactional and rolled back: no payment is sent or account changed.
const db = process.env.PGHOST && process.env.GIFT_TEST_ALLOW_WRITE === '1' ? describe : describe.skip;
const setup = `
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '15s';
CREATE TEMP TABLE gift_test_account AS
SELECT p.user_id FROM public.profiles p
WHERE NOT EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id=p.user_id AND r.role IN ('admin','promoter'))
AND EXISTS (SELECT 1 FROM auth.users a WHERE a.id=p.user_id)
AND NOT EXISTS (SELECT 1 FROM public.deposits d WHERE d.user_id=p.user_id AND d.status='completed' AND d.method='manual')
AND NOT EXISTS (SELECT 1 FROM public.audit_logs a WHERE a.action='admin.credit' AND a.entity_id=p.user_id::text)
LIMIT 1;
DO $$ BEGIN IF NOT EXISTS(SELECT 1 FROM gift_test_account) THEN RAISE EXCEPTION 'No safe fixture account'; END IF; END $$;
GRANT SELECT ON gift_test_account TO authenticated;
SELECT set_config('request.jwt.claim.sub',(SELECT user_id::text FROM gift_test_account),true);
SELECT set_config('request.jwt.claim.role','authenticated',true);
UPDATE public.profiles SET balance=10000,gift_balance=0 WHERE user_id=(SELECT user_id FROM gift_test_account);
CREATE TEMP TABLE gift_test_plan(id uuid);
WITH plan AS (
 INSERT INTO public.investment_plans(name,element,symbol,atomic_number,min_amount,daily_return_rate,duration_days,is_active,is_one_time)
 VALUES ('Gift regression fixture','Test','T',0,500,0,1,true,false) RETURNING id
) INSERT INTO gift_test_plan SELECT id FROM plan;
`;

function run(sql: string) {
  return execFileSync('psql', ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1'], {
    input: `${setup}\n${sql}\nROLLBACK;`, encoding: 'utf8', timeout: 25000,
  }).trim().split('\n').at(-1);
}

const account = '(SELECT user_id FROM gift_test_account)';
const credit = (amount: number) => `UPDATE public.profiles SET balance=balance+${amount},gift_balance=public.gift_remaining_after_event(gift_balance,${amount},true) WHERE user_id=${account};`;
const buy = 'SELECT public.purchase_investment((SELECT id FROM gift_test_plan));';
const withdrawable = `SELECT public.get_withdrawable_amount(${account});`;

db('Unspent gifts — live database regressions', () => {
  it('allows all 10,000 FCFA earned after a 500 FCFA gift is fully spent', () => {
    expect(run(`UPDATE public.profiles SET balance=0 WHERE user_id=${account}; ${credit(500)} ${buy}
      UPDATE public.profiles SET balance=balance+10000 WHERE user_id=${account}; ${withdrawable}`)).toBe('10000');
  });
  it('keeps an intact 500 FCFA gift non-withdrawable on a 10,500 FCFA balance', () => {
    expect(run(`${credit(500)} ${withdrawable}`)).toBe('10000');
  });
  it('locks only the remaining 200 FCFA after a partial equipment purchase', () => {
    expect(run(`${credit(700)} ${buy} SELECT gift_balance FROM public.profiles WHERE user_id=${account};`)).toBe('200');
  });
  it('does not accumulate permanent locks across successive gifts and purchases', () => {
    expect(run(`${credit(500)} ${buy} ${credit(500)} ${buy} ${withdrawable}`)).toBe('10000');
  });
  it('retains the manual-credit restriction independently of gift spending', () => {
    expect(run(`${credit(500)} ${buy}
      INSERT INTO public.audit_logs(action,entity_type,entity_id,details)
      VALUES ('admin.credit','profile',${account}::text,'{"amount":2000}'::jsonb);
      INSERT INTO public.deposits(user_id,amount,phone_number,status,method)
      VALUES (${account},100,'test','completed','regression'); ${withdrawable}`)).toBe('8000');
  });
  it('rejects direct authenticated edits of the gift amount', () => {
    expect(() => run(`SET LOCAL ROLE authenticated; UPDATE public.profiles SET gift_balance=500 WHERE user_id=${account};`)).toThrow(/Le montant cadeau/);
  });
  it('prevents non-equipment debits from consuming reserved gifts', () => {
    expect(() => run(`${credit(500)} UPDATE public.profiles SET balance=100 WHERE user_id=${account};`)).toThrow(/réservés aux équipements/);
  });
  it('rejects reading another account’s withdrawable amount', () => {
    expect(() => run(`SELECT public.get_withdrawable_amount((SELECT user_id FROM public.profiles WHERE user_id<>${account} LIMIT 1));`)).toThrow(/Accès refusé/);
  });
  it('preserves promoter restrictions without a real deposit', () => {
    expect(run(`${credit(500)} ${buy}
      UPDATE public.deposits SET status='failed' WHERE user_id=${account};
      INSERT INTO public.user_roles(user_id,role) VALUES (${account},'promoter');
      SELECT public.get_withdrawable_amount(${account})=public.get_withdrawable_amount_base(${account});`)).toBe('t');
  });
});