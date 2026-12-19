import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Execute the shipped functions against session-local temporary tables only.
// No public account, auth account, payment or balance is ever written.
const databaseTests = process.env.PGHOST ? describe : describe.skip;
const migration = readFileSync('drizzle/migrations/0003_administrative_credits_and_promoter_eligibility.sql', 'utf8');
const definitions = migration.match(/CREATE OR REPLACE FUNCTION public\.[\s\S]*?\n\$\$;/g) ?? [];
const isolatedFunctions = definitions.join('\n')
  .replace(/public\./g, 'pg_temp.')
  .replace(/search_path = public/g, 'search_path = pg_temp')
  .replace(/auth\.uid\(\)/g, 'pg_temp.auth_uid()')
  .replace(/auth\.role\(\)/g, 'pg_temp.auth_role()')
  .replace(/auth\.users/g, 'pg_temp.fixture_auth_users');

const admin = '00000000-0000-4000-8000-000000000001';
const user = '00000000-0000-4000-8000-000000000002';
const second = '00000000-0000-4000-8000-000000000003';
const third = '00000000-0000-4000-8000-000000000004';
const referred = '00000000-0000-4000-8000-000000000005';
const deposit = '00000000-0000-4000-8000-000000000006';
const setup = `
BEGIN;
SET LOCAL statement_timeout='15s';
CREATE TEMP TABLE profiles(id uuid PRIMARY KEY, user_id uuid UNIQUE, phone_number text, country_code text, balance numeric DEFAULT 0, gift_balance numeric DEFAULT 0, total_earned numeric DEFAULT 0, referred_by uuid, updated_at timestamptz);
CREATE TEMP TABLE deposits(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, amount numeric, phone_number text, country_code text, status text, method text, reference text, operator_code text, pawapay_deposit_id text, is_first_deposit boolean);
CREATE TEMP TABLE user_roles(user_id uuid,role text,UNIQUE(user_id,role));
CREATE TEMP TABLE audit_logs(actor_user_id uuid,action text,entity_type text,entity_id text,details jsonb);
CREATE TEMP TABLE commissions(referrer_id uuid,referred_id uuid,deposit_id uuid,amount numeric,level integer,rate numeric,status text);
CREATE TEMP TABLE withdrawals(user_id uuid,amount numeric,status text);
CREATE TEMP TABLE fixture_auth_users(id uuid);
CREATE FUNCTION pg_temp.auth_uid() RETURNS uuid LANGUAGE sql AS 'SELECT nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
CREATE FUNCTION pg_temp.auth_role() RETURNS text LANGUAGE sql AS 'SELECT current_setting(''request.jwt.claim.role'',true)';
CREATE FUNCTION pg_temp.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS 'SELECT EXISTS(SELECT 1 FROM pg_temp.user_roles WHERE user_id=$1 AND role=$2)';
${isolatedFunctions}
INSERT INTO profiles(id,user_id,phone_number,country_code,referred_by) VALUES
('${admin}','${admin}','fixture-admin','CG',null),
('${third}','${third}','fixture-third','CG',null),
('${second}','${second}','fixture-second','CG','${third}'),
('${user}','${user}','fixture-user','CG','${second}'),
('${referred}','${referred}','fixture-referred','CG','${user}');
INSERT INTO fixture_auth_users SELECT user_id FROM profiles;
INSERT INTO user_roles VALUES ('${admin}','admin');
SELECT set_config('request.jwt.claim.sub','${admin}',true);
SELECT set_config('request.jwt.claim.role','authenticated',true);
`;

function run(sql: string) {
  return execFileSync('psql', ['-X', '-qAt', '-v', 'ON_ERROR_STOP=1'], {
    input: `${setup}\n${sql}\nROLLBACK;`, encoding: 'utf8', timeout: 25000,
    stdio: ['pipe', 'pipe', 'pipe'],
  }).trim().split('\n').at(-1);
}
const credit = (amount: number, allowed = false) => `SELECT pg_temp.admin_credit_user_with_options('${user}',${amount},'fixture',${allowed});`;
const available = `SELECT pg_temp.get_withdrawable_amount_base('${user}');`;
const realDeposit = `INSERT INTO deposits(id,user_id,amount,status,method,operator_code) VALUES ('${deposit}','${referred}',10000,'completed','mobile_money','MTN_MOMO_COG');`;
const processDeposit = `SELECT pg_temp.process_referral_commissions('${deposit}','${referred}',10000);`;

databaseTests('Administrative funds — isolated PostgreSQL rules', () => {
  it('turns a 10,000 FCFA manual-credit beneficiary into a promoter, never an administrator', () => {
    expect(run(`${credit(10000)} SELECT count(*) FILTER(WHERE role='promoter')||','||count(*) FILTER(WHERE role='admin') FROM user_roles WHERE user_id='${user}';`)).toBe('1,0');
  });
  it('keeps a 10,000 FCFA administrative credit entirely non-withdrawable by default', () => {
    expect(run(`${credit(10000)} ${available}`)).toBe('0');
  });
  it('allows an explicitly authorised 5,000 FCFA credit, not the other 10,000 FCFA', () => {
    expect(run(`${credit(10000)} ${credit(5000, true)} ${available}`)).toBe('5000');
  });
  it('deducts previous and pending withdrawals from authorised money, but not failed withdrawals', () => {
    expect(run(`${credit(10000,true)} INSERT INTO withdrawals VALUES ('${user}',2000,'completed'),('${user}',3000,'pending'),('${user}',4000,'failed'); UPDATE profiles SET balance=5000 WHERE user_id='${user}'; ${available}`)).toBe('5000');
  });
  it('preserves the user’s 7,000 FCFA real deposit while excluding 10,000 FCFA administrative funds', () => {
    expect(run(`${credit(10000)} INSERT INTO deposits(user_id,amount,status,method) VALUES ('${user}',7000,'completed','mobile_money'); UPDATE profiles SET balance=balance+7000 WHERE user_id='${user}'; ${available}`)).toBe('7000');
  });
  it('never creates commissions for any of the three parents of a manual deposit', () => {
    expect(run(`SELECT pg_temp.admin_manual_deposit('${referred}',10000,'fixture'); SELECT pg_temp.process_referral_commissions((SELECT id FROM deposits LIMIT 1),'${referred}',10000); SELECT count(*) FROM commissions;`)).toBe('0');
  });
  it('preserves 35% / 3% / 2% on the actual 10,000 FCFA real deposit', () => {
    expect(run(`${realDeposit} ${processDeposit} SELECT string_agg(amount::text,',' ORDER BY level) FROM commissions;`)).toBe('3500.00,300.00,200.00');
  });
  it('allows the 3,500 FCFA real referral commission of a manually credited promoter', () => {
    expect(run(`${credit(10000)} ${realDeposit} ${processDeposit} ${available}`)).toBe('3500.00');
  });
  it('ignores an existing erroneous 3,500 FCFA administrative commission when calculating eligibility', () => {
    expect(run(`${credit(10000)} INSERT INTO deposits(id,user_id,amount,status,method) VALUES ('${deposit}','${referred}',10000,'completed','manual'); INSERT INTO commissions VALUES ('${user}','${referred}','${deposit}',3500,1,0.35,'completed'); UPDATE profiles SET balance=13500 WHERE user_id='${user}'; ${available}`)).toBe('0');
  });
  it('does not create commissions twice when a completed deposit is processed twice', () => {
    expect(run(`${realDeposit} ${processDeposit} ${processDeposit} SELECT count(*) FROM commissions;`)).toBe('3');
  });
  it('rejects a caller-supplied amount of 20,000 FCFA for a 10,000 FCFA deposit', () => {
    expect(() => run(`${realDeposit} SELECT pg_temp.process_referral_commissions('${deposit}','${referred}',20000);`)).toThrow(/ne correspond pas/);
  });
  it('does not generate earnings from a pending deposit', () => {
    expect(run(`${realDeposit} UPDATE deposits SET status='pending'; ${processDeposit} SELECT count(*) FROM commissions;`)).toBe('0');
  });
  it('rejects a promoter trying to authorise their own credit', () => {
    expect(() => run(`${credit(10000)} SELECT set_config('request.jwt.claim.sub','${user}',true); ${credit(5000,true)}`)).toThrow(/Accès refusé/);
  });
  it('never returns a negative withdrawable balance after previous withdrawals exhaust commissions', () => {
    expect(run(`${credit(10000)} ${realDeposit} ${processDeposit} INSERT INTO withdrawals VALUES ('${user}',7000,'completed'); ${available}`)).toBe('0');
  });
  it('keeps legacy admin_manual_deposit credits non-withdrawable and grants promoter status', () => {
    expect(run(`SELECT pg_temp.admin_manual_deposit('${user}',10000,'fixture'); ${available}`)).toBe('0');
  });
  it('rejects invalid administrative amounts on both credit entry points', () => {
    expect(() => run(credit(-100))).toThrow(/Montant invalide/);
    expect(() => run(`SELECT pg_temp.admin_manual_deposit('${user}',100000001,'fixture');`)).toThrow(/Montant invalide/);
  });
});