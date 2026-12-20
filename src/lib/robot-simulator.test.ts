import { DAYS_REQUIRED } from './robot-cycle';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DAY_MS, ROBOTS, readSession, pointsPerDay, portfolio, readSimulation, updateSimulation, utcDay, type Simulation } from './robot-simulator';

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
  it('keeps unfinished robots active across long gaps without backfilling missed days', () => {
    const state = complete(initial, start + 3);
    const second = updateSimulation(state, { type: 'activate', id: 8 }, start + 5);
    const both = complete(second, start + 6);
    expect(portfolio(both, start + 6).map(r => [r.points, r.missed])).toEqual([[300, 5], [100000, 1]]);
    const later = complete(readSimulation(JSON.stringify(both)), start + 500);
    expect(portfolio(later, start + 500).map(r => [r.active, r.points, r.remaining])).toEqual([[true, 450, 17], [true, 200000, 18]]);
    expect(updateSimulation(later, { type: 'activate', id: 1 }, start + 501)).toBe(later);
  });
  it.each(ROBOTS)('stops $reference at exactly its own initial target, on its twentieth validated day', robot => {
    expect(DAYS_REQUIRED).toBe(20);
    let state = updateSimulation(readSimulation(null), { type: 'activate', id: robot.id }, start);
    for (let i = 0; i < 19; i++) state = complete(state, start + 2 * i);
    const last = start + 38;
    expect(portfolio(state, last)[0]).toMatchObject({
      active: true, remaining: 1, finishedOn: null, pointsLeft: pointsPerDay(robot), points: 19 * pointsPerDay(robot),
    });
    const finished = complete(state, last);
    expect(portfolio(finished, last)[0]).toMatchObject({
      active: false, done: true, remaining: 0, missed: 19, finishedOn: last, points: robot.capital, pointsLeft: 0,
    });
    expect(complete(finished, last)).toBe(finished);
    expect(complete(finished, last + 1)).toBe(finished);
    expect(updateSimulation(finished, { type: 'activate', id: robot.id }, last)).toBe(finished);
    const later = readSimulation(JSON.stringify(finished));
    expect(portfolio(later, last + 500)[0]).toMatchObject({ active: false, done: false, missed: 19, points: robot.capital });
    const restarted = updateSimulation(later, { type: 'activate', id: robot.id }, last + 1);
    expect(portfolio(restarted, last + 1).map(r => [r.active, r.points])).toEqual([[false, robot.capital], [true, 0]]);
  });
  it('excludes bonuses and does not share progress between two robots', () => {
    const state = readSimulation(JSON.stringify({ christmasPoints: 300, runs: [
      { robotId: 1, start, completed: Array.from({ length: 19 }, (_, i) => start + i), bonus: 300 },
      { robotId: 8, start, completed: [start] },
    ] }));
    expect(portfolio(state, start + 19)[0]).toMatchObject({ active: true, remaining: 1, points: 2850 });
    const both = complete(state, start + 19);
    expect(portfolio(both, start + 19).map(r => [r.active, r.points])).toEqual([[false, 3000], [true, 200000]]);
  });
  it('keeps the historical sessions but caps old scores and never credits two cycles together', () => {
    const sessions = Array.from({ length: 365 }, (_, i) => start + i);
    const legacy = readSimulation(JSON.stringify({ runs: [
      { robotId: 1, start, completed: sessions },
      { robotId: 2, start, completed: [start] },
      { robotId: 2, start: start + 365, completed: [] },
    ] }));
    const [capped, archived, active] = portfolio(complete(legacy, start + 366), start + 366);
    expect(capped.history).toHaveLength(365);
    expect(capped.completed).toHaveLength(20);
    expect(capped).toMatchObject({ points: 3000, finishedOn: start + 19, missed: 0 });
    expect(archived).toMatchObject({ archived: true, active: false, points: 350 });
    expect(active).toMatchObject({ archived: false, active: true, points: 350 });
  });
  it('uses UTC midnight as the daily boundary', () => {
    expect(utcDay((start + 1) * DAY_MS - 1)).toBe(start);
    expect(utcDay((start + 1) * DAY_MS)).toBe(start + 1);
  });
  it('rejects corrupted history and duplicate day keys', () => {
    expect(() => readSimulation('{"runs":null}')).toThrow();
    expect(() => readSimulation(JSON.stringify({ runs: [{ robotId: 1, start, completed: [start, start] }] }))).toThrow();
  });
});
