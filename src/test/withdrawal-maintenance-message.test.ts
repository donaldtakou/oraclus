import { describe, expect, it } from 'vitest';
import {
  maintenanceQueue,
  WITHDRAWAL_MAINTENANCE_MESSAGE,
  WITHDRAWAL_QUEUED_MESSAGE,
} from '../../supabase/functions/_shared/withdrawal-maintenance.ts';

const withdrawalId = '00000000-0000-4000-8000-000000000001';

describe('Retrait en pause : ce que voit l’utilisateur', () => {
  it('affiche un message neutre sans mentionner la maintenance ni le fournisseur', () => {
    const message = maintenanceQueue(withdrawalId).message;
    expect(message).toBe('Retrait enregistré. Le paiement sera effectué automatiquement.');
    expect(message.toLowerCase()).not.toContain('maintenance');
    expect(message.toLowerCase()).not.toContain('iberion');
  });

  it('garde la raison interne pour l’administrateur', () => {
    const queued = maintenanceQueue(withdrawalId);
    expect(queued.reason).toBe(WITHDRAWAL_MAINTENANCE_MESSAGE);
    expect(queued.status).toBe('pending');
    expect(queued.maintenance).toBe(true);
  });

  it('utilise le même message neutre pour toute nouvelle demande', () => {
    expect(WITHDRAWAL_QUEUED_MESSAGE).toBe(maintenanceQueue('autre-id').message);
  });
});
