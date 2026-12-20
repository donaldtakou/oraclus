export const WITHDRAWAL_MAINTENANCE_MESSAGE = 'Maintenance des retraits en cours. Votre retrait est enregistré et reste en attente. Ne faites pas une deuxième demande.'

export const WITHDRAWAL_QUEUED_MESSAGE = 'Retrait enregistré et en attente. Paiement non confirmé. Consultez votre historique avant toute nouvelle demande.'

// Fail closed: an unavailable setting must never authorise a payout.
export async function withdrawalMaintenanceActive(admin: { rpc: (name: string) => PromiseLike<{ data: unknown; error: unknown }> }) {
  try {
    const { data, error } = await admin.rpc('withdrawal_maintenance_active')
    return Boolean(error) || data !== false
  } catch {
    return true
  }
}

export function maintenanceQueue(withdrawalId: string) {
  return { success: true, auto: false, status: 'pending', withdrawalId, maintenance: true, message: WITHDRAWAL_MAINTENANCE_MESSAGE, reason: WITHDRAWAL_MAINTENANCE_MESSAGE }
}
