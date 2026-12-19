// ROYAL INVEST - Investment Plans (fetched from DB, this file provides utility)

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('fr-FR').format(amount) + ' FCFA';
};
