// ORACLYS — Règles économiques de la plateforme

export const COMMISSION_RATES = {
  level1: 35,
  level2: 3,
  level3: 2,
};

// Retraits — automatiques, 24H/24, 7J/7
export const WITHDRAWAL_CONFIG = {
  minAmount: 2000,
  maxAmount: 500000,
  feePercent: 15,
  maxPerDay: Number.POSITIVE_INFINITY,
  allowedDays: [0, 1, 2, 3, 4, 5, 6] as number[],
  openHour: 0,
  closeHour: 24,
};

// Kept for backward-compat with older UI (variable input now)
export const WITHDRAWAL_AMOUNTS: number[] = [];

export const isWithdrawalOpen = (): { open: boolean; label: string } => {
  return { open: true, label: `Ouvert 24H/24 · 7J/7` };
};

// Dépôt minimum
export const DEPOSIT_MIN = 2000;

