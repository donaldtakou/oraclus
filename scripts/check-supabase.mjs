import { readFileSync } from 'node:fs';
import { loadEnv } from 'vite';
import { SASPAY_NETWORKS, supportsSasPayCountry } from '../supabase/functions/_shared/payment-rules.ts';

// Only public, read-only operations. Never print response bodies, keys or account data.
const env = loadEnv('production', process.cwd(), 'VITE_SUPABASE_');
const config = readFileSync('supabase/config.toml', 'utf8');
const ref = config.match(/^project_id\s*=\s*"([a-z0-9]+)"/m)?.[1];
const url = env.VITE_SUPABASE_URL?.trim().replace(/\/$/, '');
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
if (!ref || url !== `https://${ref}.supabase.co`) {
  console.error('L’URL de production et le projet de supabase/config.toml ne correspondent pas.');
  process.exit(1);
}
if (!/^sb_publishable_[\w-]+$/.test(key ?? '')) {
  console.error('Le diagnostic nécessite la clé publique sb_publishable_ du projet.');
  process.exit(1);
}

async function read(path, params) {
  const response = await fetch(url + path, {
    method: params ? 'POST' : 'GET',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: params ? JSON.stringify(params) : undefined,
    signal: AbortSignal.timeout(15000),
    redirect: 'error',
  });
  const data = await response.json().catch(() => null);
  return { status: response.status, ok: response.ok, data };
}

// OPTIONS checks the routes used by the browser without invoking a payment.
async function paymentRoute(name, label) {
  try {
    const response = await fetch(url + '/functions/v1/' + name, {
      method: 'OPTIONS',
      headers: {
        Origin: 'http://127.0.0.1:8080',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'apikey, authorization, content-type, x-client-info',
      },
      signal: AbortSignal.timeout(15000),
      redirect: 'error',
    });
    const body = await response.json().catch(() => null);
    const missing = response.status === 404 && body?.code === 'NOT_FOUND';
    console.log(label, '·', name, '· OPTIONS', response.status,
      missing ? '· fonction introuvable' : response.ok ? '· réponse au contrôle préliminaire uniquement' : '· accès non confirmé');
    return response.ok;
  } catch {
    console.warn(label, '· contrôle impossible');
    return false;
  }
}

async function checkAccounts() {
  const auth = await read('/auth/v1/settings');
  if (!auth.ok || !auth.data?.external?.email || auth.data.disable_signup || !auth.data.mailer_autoconfirm) {
    console.error(`Inscription par numéro indisponible. Vérifiez Auth, les inscriptions et la confirmation automatique (HTTP ${auth.status}).`);
    process.exitCode = 1;
    return;
  }
  console.log(`Supabase Auth accessible sur ${ref}.`);
  const tables = {
    profiles: 'user_id,phone_number,country_code,balance,gift_balance',
    investment_plans_listing: 'id,min_amount,is_active',
    deposits: 'id,user_id,amount,status,created_at,phone_number,payment_provider',
    withdrawals: 'id,user_id,amount,status,created_at,net_amount,payment_provider',
    investments: 'id,user_id,amount,status,created_at,plan_id',
    commissions: 'id,referrer_id,amount,level,created_at',
  };
  for (const [table, fields] of Object.entries(tables)) {
    const result = await read(`/rest/v1/${table}?select=${fields}&limit=0`);
    if (!result.ok || !Array.isArray(result.data)) {
      console.error(`Lecture du schéma de ${table} impossible (HTTP ${result.status}).`);
      process.exitCode = 1;
    }
  }
  if (!process.exitCode) console.log('Les requêtes de base sont acceptées par l’API REST.');

  const plans = JSON.parse(readFileSync('src/lib/registration-phone-plans.json', 'utf8'));
  const mismatches = [];
  for (const [country, plan] of Object.entries(plans)) {
    const result = await read('/rest/v1/rpc/registration_phone_is_valid', {
      p_country: country, p_national: plan.example,
    });
    if (!result.ok || result.data !== true) mismatches.push(country);
  }
  if (mismatches.length) console.warn('Exemples de numéros non validés par le serveur pour', mismatches.join(', '));
  console.log('Formats acceptés pour l’inscription', Object.keys(plans).filter(code => !mismatches.includes(code)).join(', ') || 'aucun confirmé');
  if (mismatches.length && process.argv.includes('--strict')) process.exitCode = 1;
}

async function checkPayments() {
  const routesOk = await Promise.all([
    paymentRoute('saspay-deposit', 'Dépôt'),
    paymentRoute('saspay-payout-quote', 'Tarif du retrait'),
    paymentRoute('withdrawal-auto', 'Retrait'),
  ]);
  const quoteFields = ['saspay_fee_estimate', 'saspay_recipient_estimate'];
  const quotes = await Promise.all(quoteFields.map(name => read('/rest/v1/withdrawals?select=' + name + '&limit=0')));
  quotes.forEach((result, i) => {
    if (!result.ok) console.warn(quoteFields[i], result.data?.code === '42703' ? 'colonne absente' : 'lecture impossible', '· HTTP', result.status);
  });
  const coverage = await read('/functions/v1/pawapay-check-availability', {});
  const { provider, connected, environment, maintenance, operators } = coverage.data ?? {};
  // Report the application response separately from the capabilities of the provider.
  const live = coverage.ok && provider === 'saspay' && connected === true &&
    environment === 'production' && typeof maintenance === 'boolean';
  const countries = live ? Object.keys(SASPAY_NETWORKS).filter(supportsSasPayCountry) : [];
  const routes = code => Object.keys(SASPAY_NETWORKS[code]).map(key => operators?.[key]);
  const payins = countries.filter(code => routes(code).some(op => op?.canDeposit === true));
  const payouts = countries.filter(code => !maintenance &&
    routes(code).some(op => op?.payoutConfigured === true && op.canPayout === true));
  const enabled = payins.filter(code => payouts.includes(code));
  const entries = operators && typeof operators === 'object' && !Array.isArray(operators) ? Object.values(operators) : [];
  const valid = entries.filter(op => ['canDeposit', 'payoutConfigured', 'canPayout'].every(field => typeof op?.[field] === 'boolean'));
  const available = enabled.length > 0;
  console.log('Contrôle ORACLYS · HTTP', coverage.status, '· fournisseur SasPay', provider === 'saspay', '· connexion confirmée', connected === true);
  console.log('Environnement', ['production', 'sandbox'].includes(environment) ? environment : 'non communiqué');
  console.log('Opérateurs avec indicateurs complets', valid.length, 'sur', entries.length);
  console.log('État de maintenance', typeof maintenance !== 'boolean' ? 'non communiqué' : maintenance ? 'active' : 'inactive');
  console.log('Dépôts confirmés par ORACLYS', payins.join(', ') || 'aucun pays confirmé');
  console.log('Retraits confirmés par ORACLYS', payouts.join(', ') || 'aucun pays confirmé');
  console.log('Pays avec dépôt et retrait confirmés', enabled.join(', ') || 'aucun');
  if (process.argv.includes('--strict') && (quotes.some(result => !result.ok) || !routesOk.every(Boolean) || !available || valid.length !== entries.length)) process.exitCode = 1;
}

async function check() {
  if (!process.argv.includes('--payments-only')) await checkAccounts();
  await checkPayments();
}

check().catch(() => {
  console.error('Diagnostic interrompu. Vérifiez le réseau et la disponibilité du projet Supabase.');
  process.exitCode = 1;
});
