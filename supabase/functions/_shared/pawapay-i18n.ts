// Traductions des messages d'erreur PawaPay (anglais -> français)
// Couvre à la fois les messages textuels et les codes de rejet.

const MESSAGE_MAP: Record<string, string> = {
  // Messages textuels courants renvoyés par PawaPay
  'the customer does not have amount fund to complete the payment.':
    "Le client n'a pas suffisamment de fonds pour effectuer le paiement.",
  'the customer does not have enough funds to complete the payment.':
    "Le client n'a pas suffisamment de fonds pour effectuer le paiement.",
  'the customer is not available': 'Le client est injoignable ou ce numéro est indisponible.',
  'the customer is not reachable': 'Le client est injoignable ou ce numéro est indisponible.',
  'the operator is not available': "L'opérateur est temporairement indisponible. Réessayez dans quelques minutes.",
  'the operator is temporarily unavailable': "L'opérateur est temporairement indisponible. Réessayez dans quelques minutes.",
  'the transaction has been rejected': 'La transaction a été refusée.',
  'the transaction was rejected': 'La transaction a été refusée.',
  'transaction rejected': 'La transaction a été refusée.',
  'insufficient balance': 'Solde insuffisant sur votre compte mobile.',
  'payer limit reached': 'Limite de transaction atteinte. Réessayez plus tard.',
  'payer not found': 'Numéro de téléphone introuvable. Vérifiez le numéro.',
  'deposits not allowed': "Cet opérateur n'est pas disponible pour les dépôts. Veuillez choisir un autre opérateur.",
  'payouts not allowed': "Cet opérateur n'est pas disponible pour les retraits. Veuillez choisir un autre opérateur.",
  'parameter invalid': 'Numéro de téléphone ou code de pré-autorisation invalide. Vérifiez votre saisie.',
  'pre-authorisation required': 'Code de pré-autorisation requis. Composez *144*4*6*MONTANT# sur votre téléphone Orange, puis saisissez le code reçu.',
  'pre-authorisation invalid': 'Code de pré-autorisation invalide. Vérifiez le code reçu sur votre téléphone.',
  'invalid phone number': 'Numéro de téléphone invalide pour cet opérateur. Vérifiez votre sélection.',
  'timeout': 'La demande a expiré. Vérifiez sur votre téléphone ou réessayez.',
  'duplicate transaction': 'Transaction en double détectée. Réessayez dans quelques minutes.',
  'amount too low': 'Le montant est trop faible pour cet opérateur.',
  'amount too high': 'Le montant dépasse la limite autorisée pour cet opérateur.',
  'currency not supported': 'Devise non supportée pour ce pays.',
  'country not supported': 'Pays non supporté par PawaPay.',
  'correspondent not found': "Opérateur non reconnu. Veuillez choisir un autre opérateur.",
  'service unavailable': 'Service PawaPay temporairement indisponible. Réessayez plus tard.',
  'internal server error': 'Erreur interne PawaPay. Réessayez plus tard.',
}

const CODE_MAP: Record<string, string> = {
  CORRESPONDENT_TEMPORARILY_UNAVAILABLE: "L'opérateur est temporairement indisponible. Réessayez dans quelques minutes.",
  PAYER_NOT_FOUND: 'Numéro de téléphone introuvable. Vérifiez le numéro.',
  PAYER_LIMIT_REACHED: 'Limite de transaction atteinte. Réessayez plus tard.',
  INSUFFICIENT_BALANCE: 'Solde insuffisant sur votre compte mobile.',
  DEPOSITS_NOT_ALLOWED: "Cet opérateur n'est pas disponible pour les dépôts. Veuillez choisir un autre opérateur.",
  PAYOUTS_NOT_ALLOWED: "Cet opérateur n'est pas disponible pour les retraits. Veuillez choisir un autre opérateur.",
  PARAMETER_INVALID: 'Numéro de téléphone ou code de pré-autorisation invalide. Vérifiez votre saisie.',
  PRE_AUTHORISATION_REQUIRED: 'Code de pré-autorisation requis. Composez *144*4*6*MONTANT# sur votre téléphone Orange, puis saisissez le code reçu.',
  PRE_AUTHORISATION_INVALID: 'Code de pré-autorisation invalide. Vérifiez le code reçu sur votre téléphone.',
  INVALID_PHONE_NUMBER: 'Numéro de téléphone invalide pour cet opérateur. Vérifiez votre sélection.',
  TIMEOUT: 'La demande a expiré. Vérifiez sur votre téléphone ou réessayez.',
  DUPLICATE_TRANSACTION: 'Transaction en double détectée. Réessayez dans quelques minutes.',
  AMOUNT_TOO_LOW: 'Le montant est trop faible pour cet opérateur.',
  AMOUNT_TOO_HIGH: 'Le montant dépasse la limite autorisée pour cet opérateur.',
  CURRENCY_NOT_SUPPORTED: 'Devise non supportée pour ce pays.',
  COUNTRY_NOT_SUPPORTED: 'Pays non supporté par PawaPay.',
  CORRESPONDENT_NOT_FOUND: "Opérateur non reconnu. Veuillez choisir un autre opérateur.",
  SERVICE_UNAVAILABLE: 'Service PawaPay temporairement indisponible. Réessayez plus tard.',
  INTERNAL_SERVER_ERROR: 'Erreur interne PawaPay. Réessayez plus tard.',
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[.,;:!?]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function translatePawaPayMessage(raw?: string | null): string | null {
  if (!raw) return null
  const normalized = normalize(raw)
  return MESSAGE_MAP[normalized] || null
}

export function translatePawaPayCode(code?: string | null): string | null {
  if (!code) return null
  return CODE_MAP[code.toUpperCase()] || null
}

export function localizePawaPayError(result?: Record<string, unknown> | null): string {
  if (!result) return 'Une erreur est survenue avec PawaPay.'

  const rejection = result.rejectionReason as Record<string, string> | undefined
  const failure = result.failureReason as Record<string, string> | undefined

  const code = rejection?.rejectionCode || failure?.failureCode
  const message = rejection?.rejectionMessage || failure?.failureMessage || (result.message as string)

  // Priorité : code connu, puis message textuel, puis message brut
  return translatePawaPayCode(code)
    || translatePawaPayMessage(message)
    || translatePawaPayMessage(String(result.status || ''))
    || message
    || 'Une erreur est survenue avec PawaPay.'
}
