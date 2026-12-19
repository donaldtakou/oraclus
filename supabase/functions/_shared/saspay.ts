import { sasPayApiKey, sasPayBaseUrl, type SasPayKeyPurpose } from './saspay-env.ts'

type SasPayInit = { method?: 'GET' | 'POST'; body?: Record<string, unknown>; idempotencyKey?: string }
export type SasPayResult = { ok: boolean; status: number; data: Record<string, unknown> | unknown[] | null; error: string | null }

export async function sasPayRequest(path: string, purpose: SasPayKeyPurpose, init: SasPayInit = {}): Promise<SasPayResult> {
  const key = sasPayApiKey(purpose)
  if (!key) return { ok: false, status: 503, data: null, error: 'Clé SasPay absente ou environnement incompatible' }

  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }
  if (init.idempotencyKey) headers['Idempotency-Key'] = init.idempotencyKey

  try {
    const response = await fetch(`${sasPayBaseUrl()}/api/v1${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(20_000),
    })
    const payload: unknown = await response.json().catch(() => ({}))
    const root = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload as Record<string, unknown> : {}
    const nested = Array.isArray(payload)
      ? payload
      : root.data && typeof root.data === 'object'
        ? root.data as Record<string, unknown> | unknown[]
        : root
    const errorValue = root.message ?? root.error ?? root.code
    return {
      ok: response.ok,
      status: response.status,
      data: nested,
      error: typeof errorValue === 'string' ? errorValue : null,
    }
  } catch {
    return { ok: false, status: 0, data: null, error: 'Connexion SasPay momentanément indisponible' }
  }
}
