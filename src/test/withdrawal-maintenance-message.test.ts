import { describe, expect, it } from 'vitest';
import {
  maintenanceQueue,
  WITHDRAWAL_MAINTENANCE_MESSAGE,
  WITHDRAWAL_QUEUED_MESSAGE,
} from '../../supabase/functions/_shared/withdrawal-maintenance.ts';

const withdrawalId = '00000000-0000-4000-8000-000000000001';

describe('Retrait en pause : ce que voit l’utilisateur', () => {
  it('affiche la pause et ne promet pas de paiement', () => {
    const message = maintenanceQueue(withdrawalId).message;
    expect(message).toBe(WITHDRAWAL_MAINTENANCE_MESSAGE);
    expect(message).toContain('en attente');
    expect(message).toContain('Ne faites pas une deuxième demande');
  });

  it('conserve un statut en attente pendant la pause', () => {
    const queued = maintenanceQueue(withdrawalId);
    expect(queued.reason).toBe(WITHDRAWAL_MAINTENANCE_MESSAGE);
    expect(queued.status).toBe('pending');
    expect(queued.maintenance).toBe(true);
  });

  it('ne présente pas la mise en attente comme un paiement futur certain', () => {
    expect(WITHDRAWAL_QUEUED_MESSAGE).toContain('Paiement non confirmé');
    expect(WITHDRAWAL_QUEUED_MESSAGE).not.toContain('sera effectué');
  });
});
