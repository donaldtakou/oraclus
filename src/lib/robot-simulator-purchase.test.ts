import { describe, expect, it } from 'vitest';
import { readSimulation, updateSimulation, utcDay } from './robot-simulator';

const day = utcDay(Date.UTC(2026, 11, 20));
const purchaseId = '00000000-0000-4000-8000-000000000001';

describe('purchased robot test cycles', () => {
  it('associates an activated cycle with its server purchase', () => {
    const state = updateSimulation(readSimulation(null), { type: 'activate', id: 1, purchaseId }, day);
    expect(state.runs[0]).toMatchObject({ robotId: 1, purchaseId, start: day, completed: [] });
  });

  it('allows a purchased cycle to replace an unfinished legacy local-only cycle', () => {
    const legacy = readSimulation(JSON.stringify({ runs: [{ robotId: 1, start: day - 2, cycleDays: 29, completed: [day - 2] }] }));
    const state = updateSimulation(legacy, { type: 'activate', id: 1, purchaseId }, day);
    expect(state.runs).toHaveLength(2);
    expect(state.runs[1]).toMatchObject({ robotId: 1, purchaseId, start: day });
  });
});
