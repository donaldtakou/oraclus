export async function paymentErrorBody(error: unknown): Promise<{ error?: string; status?: string; depositId?: string; code?: string }> {
  if (error && typeof error === 'object' && 'context' in error && error.context instanceof Response) {
    try {
      const body: unknown = await error.context.clone().json();
      if (body && typeof body === 'object' && !Array.isArray(body)) return body;
    } catch { /* A proxy may return a non-JSON response. */ }
  }
  return {};
}

/** Extract the safe user-facing error returned by an Edge Function on non-2xx responses. */
export async function paymentErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error && typeof error === 'object' && 'context' in error && error.context instanceof Response) {
    const body = await paymentErrorBody(error);
    if (error.context.status === 404 && body.code === 'NOT_FOUND') {
      return 'Le serveur ORACLYS ne trouve pas le service demandé. Vérifiez votre historique avant toute nouvelle demande.';
    }
    if (typeof body.error === 'string') return body.error;
    if (error.context.status === 401) return 'Votre session a expiré. Reconnectez-vous avant de réessayer.';
  }
  return fallback;
}
