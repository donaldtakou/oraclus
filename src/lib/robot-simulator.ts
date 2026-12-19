import { z } from 'zod';
import { loadMarketRows, readCandle } from '@/lib/market';

// Educational scenarios only. None of these IDs are investment plan IDs.
export const ROBOTS = [
  { id: 1, reference: 'KuCoin', base: 'LINK', capital: 3000 },
  { id: 2, reference: 'Coinbase', base: 'ADA', capital: 7000 },
  { id: 3, reference: 'MEXC', base: 'DOGE', capital: 18000 },
  { id: 4, reference: 'OKX', base: 'XRP', capital: 45000 },
  { id: 5, reference: 'Gate', base: 'SOL', capital: 90000 },
  { id: 6, reference: 'Bybit', base: 'BNB', capital: 250000 },
  { id: 7, reference: 'Uniswap', base: 'ETH', capital: 500000 },
  { id: 8, reference: 'Binance', base: 'BTC', capital: 2000000 },
] as const;
export type Robot = typeof ROBOTS[number];
export const TERM = 365;
export const DAY_MS = 86_400_000;
export const utcDay = (now = Date.now()) => Math.floor(now / DAY_MS);
export const dayLabel = (day: number) => new Date(day * DAY_MS).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
export const pointsPerDay = (robot: Robot) => robot.capital * 5 / 100;
export const number = new Intl.NumberFormat('fr-FR').format;

export async function readSession(robot: Robot, day: number, signal?: AbortSignal) {
  const start = (day - 1) * DAY_MS;
  const params = new URLSearchParams({ symbol: robot.base + 'USDT', interval: '1d', startTime: String(start), limit: '1' });
  const rows = await loadMarketRows('klines?' + params, signal);
  const candle = readCandle(rows[0], Date.now());
  if (!candle?.isClosed || candle.openTime !== start || candle.closeTime !== start + DAY_MS - 1) throw new Error('Séance indisponible');
  return candle;
}

const dayNumber = z.number().int().min(0).max(100_000);
const schema = z.object({
  runs: z.array(z.object({
    robotId: z.number().int().min(1).max(ROBOTS.length),
    start: dayNumber,
    completed: z.array(dayNumber).max(TERM),
  })),
});
export type Simulation = z.infer<typeof schema>;

export function readSimulation(raw: string | null): Simulation {
  if (!raw) return { runs: [] };
  const saved = schema.parse(JSON.parse(raw));
  for (const run of saved.runs) {
    if (new Set(run.completed).size !== run.completed.length ||
        run.completed.some(d => d < run.start || d >= run.start + TERM)) {
      throw new Error('Historique invalide');
    }
  }
  return saved;
}

export function portfolio(state: Simulation, day: number) {
  return state.runs.map(run => {
    const robot = ROBOTS.find(item => item.id === run.robotId)!;
    const end = run.start + TERM;
    const active = run.start <= day && day < end;
    const done = run.completed.includes(day);
    const missed = Math.min(TERM, Math.max(0, day - run.start)) - run.completed.filter(d => d < day).length;
    const points = pointsPerDay(robot) * run.completed.filter(d => d <= day).length;
    return { ...run, robot, end, active, done, missed, points };
  });
}

export type SimulationAction =
  | { type: 'activate'; id: number }
  | { type: 'replay'; id: number; sessionDay: number };

export function updateSimulation(state: Simulation, action: SimulationAction, day: number): Simulation {
  if (action.type === 'activate') {
    if (!ROBOTS.some(robot => robot.id === action.id) ||
        state.runs.some(run => run.robotId === action.id && day < run.start + TERM)) return state;
    return { ...state, runs: [...state.runs, { robotId: action.id, start: day, completed: [] }] };
  }
  const pending = (run: Simulation['runs'][number]) =>
    run.robotId === action.id && run.start <= day && day < run.start + TERM && !run.completed.includes(day);
  if (!state.runs.some(pending)) return state;
  if (action.sessionDay !== day - 1) return state;
  return {
    ...state,
    runs: state.runs.map(run => pending(run) ? { ...run, completed: [...run.completed, day] } : run),
  };
}
