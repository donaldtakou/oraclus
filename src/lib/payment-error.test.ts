import { expect, it } from 'vitest';
import { paymentErrorMessage } from './payment-error';

it('extracts a validation reason from a failed payment response', async () => {
  const error = { context: new Response(JSON.stringify({ error: 'Numéro incomplet : 9 chiffres attendus (8/9)' }), { status: 400 }) };
  expect(await paymentErrorMessage(error, 'fallback')).toBe('Numéro incomplet : 9 chiffres attendus (8/9)');
});
it('handles expired sessions without a JSON response', async () => {
  expect(await paymentErrorMessage({ context: new Response('', { status: 401 }) }, 'fallback')).toContain('session a expiré');
});
it('keeps network failures safe and leaves the response body readable', async () => {
  expect(await paymentErrorMessage(new Error('internal detail'), 'fallback')).toBe('fallback');
  const response = new Response(JSON.stringify({ error: 'Solde retirable insuffisant' }), { status: 400 });
  await paymentErrorMessage({ context: response }, 'fallback');
  expect(response.bodyUsed).toBe(false);
});