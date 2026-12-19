import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAY_MS, TERM, ROBOTS, readSession, pointsPerDay, portfolio, readSimulation, updateSimulation, utcDay, type Simulation } from './robot-simulator';

const start = utcDay(Date.UTC(2026, 11, 19, 21, 30));
const initial = updateSimulation(readSimulation(null), { type: 'activate', id: 1 }, start);
const complete = (state: Simulation, day: number) =>
  state.runs.reduce((acc, { robotId }) =>
    updateSimulation(acc, { type: 'replay', id: robotId, sessionDay: day - 1 }, day), state);
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('Non-monetary robot exercises', () => {
  it('orders the requested tiers and uses simple daily points on the original capital', () => {
    expect(ROBOTS.map(r => r.capital)).toEqual([3000, 7000, 18000, 45000, 90000, 250000, 500000, 2000000]);
    expect(ROBOTS.map(pointsPerDay)).toEqual([150, 350, 900, 2250, 4500, 12500, 25000, 100000]);
    expect(ROBOTS.at(-1)?.reference).toBe('Binance');
  });
  it('accepts the previous session only, independently for each active robot', () => {
    const both = updateSimulation(initial, { type: 'activate', id: 8 }, start);
    const run = { type: 'replay', id: 1, sessionDay: start - 1 } as const;
    expect(updateSimulation(both, { ...run, id: 2 }, start)).toBe(both);
    expect(updateSimulation(both, run, start + 1)).toBe(both);
    expect(updateSimulation(both, { ...run, sessionDay: start }, start)).toBe(both);
    const partial = updateSimulation(both, run, start);
    expect(portfolio(partial, start + 1).map(r => [r.points, r.missed])).toEqual([[150, 0], [0, 1]]);
  });
  it('requires a successful closed candle on the right date', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(start * DAY_MS + 1);
    const from = (start - 1) * DAY_MS;
    const candle = [from, 10, 12, 7, 8, 100, from + DAY_MS - 1];
    const request = vi.fn()
      .mockResolvedValueOnce({ ok: false })
      .mockResolvedValueOnce({ ok: true, json: async () => [] })
      .mockResolvedValue({ ok: true, json: async () => [candle] });
    vi.stubGlobal('fetch', request);
    await expect(readSession(ROBOTS[0], start)).rejects.toThrow('Marché');
    await expect(readSession(ROBOTS[0], start)).rejects.toThrow('Données');
    await expect(readSession(ROBOTS[0], start + 1)).rejects.toThrow('Séance');
    await expect(readSession(ROBOTS[0], start)).resolves.toMatchObject({ open: 10, close: 8 });
    expect(request.mock.calls[3][0]).toContain('symbol=LINKUSDT');
  });
  it('never duplicates an active robot or a daily credit, including after reload', () => {
    const state = complete(initial, start);
    expect(updateSimulation(state, { type: 'activate', id: 1 }, start + 1)).toBe(state);
    expect(updateSimulation(state, { type: 'activate', id: 9 }, start)).toBe(state);
    const again = complete(readSimulation(JSON.stringify(state)), start);
    expect(portfolio(again, start)[0]).toMatchObject({ points: 150, completed: [start], done: true });
  });
  it('tracks missed days without backfilling or extending any run', () => {
    const state = complete(initial, start + 3);
    const second = updateSimulation(state, { type: 'activate', id: 8 }, start + 5);
    const both = complete(second, start + 6);
    expect(portfolio(both, start + 6).map(r => [r.points, r.missed])).toEqual([[300, 5], [100000, 1]]);
    const expired = complete(both, start + TERM);
    expect(portfolio(expired, start + TERM).map(r => [r.active, r.points])).toEqual([[false, 300], [true, 200000]]);
    expect(updateSimulation(expired, { type: 'activate', id: 1 }, start + TERM).runs).toHaveLength(3);
  });
  it('counts the activation day and at most 365 non-compounding bonuses', () => {
    let state = initial;
    for (let i = 0; i < 367; i++) state = complete(state, start + i);
    const [run] = portfolio(state, start + TERM);
    expect(run.completed).toHaveLength(365);
    expect(run.points).toBe(54_750);
    expect(run.missed).toBe(0);
    expect(run.active).toBe(false);
    expect(utcDay((start + 1) * DAY_MS - 1)).toBe(start);
    expect(utcDay((start + 1) * DAY_MS)).toBe(start + 1);
  });
  it('rejects corrupted history and duplicate day keys', () => {
    expect(() => readSimulation('{"runs":null}')).toThrow();
    expect(() => readSimulation(JSON.stringify({ runs: [{ robotId: 1, start, completed: [start, start] }] }))).toThrow();
  });
});
