// ORACLYS — Règles économiques de la plateforme

export const COMMISSION_RATES = {
  level1: 35,
  level2: 3,
  level3: 2,
};

// Withdrawal requests and dispatch have separate rules.
export const WITHDRAWAL_CONFIG = {
  minAmount: 2000,
  maxAmount: 500000,
  feePercent: 15,
  maxPerDay: Number.POSITIVE_INFINITY,
  allowedDays: [0, 1, 2, 3, 4, 5, 6] as number[],
  openHour: 0,
  closeHour: 24,
};

export const WITHDRAWAL_TERMS = `Retrait minimum de ${WITHDRAWAL_CONFIG.minAmount.toLocaleString('fr-FR')} FCFA. ORACLYS prélève ${WITHDRAWAL_CONFIG.feePercent} %. SasPay déduit ensuite ses frais du montant reçu.`;
export const WITHDRAWAL_BUDGET_NOTICE = 'Le compte peut être débité avant le paiement. Le budget des retraits automatiques est limité à 30 % des dépôts confirmés hors crédits manuels, moins les retraits payés ou en cours. Au-delà, les demandes restent en attente. Les administrateurs et promoteurs sont exemptés de cette limite.';

// Kept for backward-compat with older UI (variable input now)
export const WITHDRAWAL_AMOUNTS: number[] = [];

export const isWithdrawalOpen = (): { open: boolean; label: string } => {
  return { open: true, label: `Ouvert 24H/24 · 7J/7` };
};

// Dépôt minimum
export const DEPOSIT_MIN = 2000;
