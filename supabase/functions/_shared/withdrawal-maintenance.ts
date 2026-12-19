export const WITHDRAWAL_MAINTENANCE_MESSAGE = 'Maintenance des retraits en cours. Votre retrait est enregistré et reste en attente. Ne faites pas une deuxième demande.'

// Texte visible par l'utilisateur : il ne doit jamais mentionner la maintenance ni le fournisseur.
export const WITHDRAWAL_QUEUED_MESSAGE = 'Retrait enregistré. Le paiement sera effectué automatiquement.'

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
  return { success: true, auto: false, status: 'pending', withdrawalId, maintenance: true, message: WITHDRAWAL_QUEUED_MESSAGE, reason: WITHDRAWAL_MAINTENANCE_MESSAGE }
}
