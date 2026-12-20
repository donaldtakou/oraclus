// This rule applies only to the free exercise. The score never enters the wallet.
export const DAYS_REQUIRED = 29;
export const PREVIOUS_DAYS = 20;

// Round the cumulative score, not each independent increment. The last day lands exactly on the target.
export function exerciseScore(target: number, count: number, days: number = DAYS_REQUIRED) {
  return Math.floor(target * Math.min(days, Math.max(0, count)) / days);
}

export function sessionPoints(target: number, position: number, days: number = DAYS_REQUIRED) {
  return exerciseScore(target, position, days) - exerciseScore(target, position - 1, days);
}

export const ROBOT_NOTICE = `Les robots sont des simulations gratuites. Après ${DAYS_REQUIRED} jours validés, chaque robot atteint son objectif en points. Les jours manqués et les bonus de Noël ne comptent pas. Les points ne sont pas retirables et ne remboursent pas votre dépôt.`;
