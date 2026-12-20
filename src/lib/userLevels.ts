// ORACLYS — Règles économiques de la plateforme

export const COMMISSION_RATES = {
  level1: 35,
  level2: 3,
  level3: 2,
};

export const FUNDING_NOTICE = 'L’équipe ORACLYS prévoit de constituer une réserve pour les retraits. Son versement et sa capacité à couvrir toutes les demandes ne sont pas vérifiés. Vous risquez de ne pas récupérer tout ou partie de votre dépôt.';
export const REFERRAL_NOTICE = `Un dépôt éligible et confirmé peut entraîner des commissions pour les parrains de niveau 1 (${COMMISSION_RATES.level1} %), de niveau 2 (${COMMISSION_RATES.level2} %) et de niveau 3 (${COMMISSION_RATES.level3} %).`;
export const CHRISTMAS_GIFT_NOTICE = 'L’équipe envisage de répartir les cadeaux de Noël selon les contributions. Le barème reste à préciser. Aucun cadeau n’est garanti.';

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
export const WITHDRAWAL_BUDGET_NOTICE = 'ORACLYS limite le budget global des retraits automatiques à 30 % des dépôts confirmés, hors crédits manuels, puis soustrait les retraits payés ou en cours. Si ce budget est insuffisant, votre demande peut rester en attente après le débit du compte. Les administrateurs et les promoteurs sont exemptés de cette limite.';

// Kept for backward-compat with older UI (variable input now)
export const WITHDRAWAL_AMOUNTS: number[] = [];

export const isWithdrawalOpen = (): { open: boolean; label: string } => {
  return { open: true, label: `Ouvert 24H/24 · 7J/7` };
};

// Dépôt minimum
export const DEPOSIT_MIN = 2000;
