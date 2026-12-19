import { readFileSync } from 'node:fs';
import { loadEnv } from 'vite';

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

async function check() {
  const auth = await read('/auth/v1/settings');
  if (!auth.ok || !auth.data?.external?.email) {
    console.error(`Authentification par e-mail indisponible (HTTP ${auth.status}).`);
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

  const quotes = await read('/rest/v1/withdrawals?select=saspay_fee_estimate,saspay_recipient_estimate&limit=0');
  if (!quotes.ok) console.warn(`Colonnes des estimations SasPay indisponibles (HTTP ${quotes.status}).`);
  const plans = JSON.parse(readFileSync('src/lib/registration-phone-plans.json', 'utf8'));
  const mismatches = [];
  for (const [country, plan] of Object.entries(plans)) {
    const result = await read('/rest/v1/rpc/registration_phone_is_valid', {
      p_country: country, p_national: plan.example,
    });
    if (!result.ok || result.data !== true) mismatches.push(country);
  }
  if (mismatches.length) console.warn('Exemples de numéros non validés par le serveur pour', mismatches.join(', '));
  const coverage = await read('/functions/v1/pawapay-check-availability', {});
  const { provider, connected, environment, operators } = coverage.data ?? {};
  const routes = Object.values(operators ?? {});
  const available = coverage.ok && provider === 'saspay' && connected === true &&
    ['production', 'sandbox'].includes(environment) && routes.some(op => op?.canDeposit) &&
    routes.some(op => op?.payoutConfigured);
  if (!available) console.warn('Couverture SasPay indisponible pour les inscriptions et les paiements.');
  else console.log(`Couverture SasPay disponible en environnement ${environment}.`);
  if (process.argv.includes('--strict') && (!quotes.ok || mismatches.length || !available)) process.exitCode = 1;
}

check().catch(() => {
  console.error('Diagnostic interrompu. Vérifiez le réseau et la disponibilité du projet Supabase.');
  process.exitCode = 1;
});
