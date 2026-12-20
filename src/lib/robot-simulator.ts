import { z } from 'zod';
import { DAYS_REQUIRED, PREVIOUS_DAYS, exerciseScore } from '@/lib/robot-cycle';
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
export const DAY_MS = 86_400_000;
export const utcDay = (now = Date.now()) => Math.floor(now / DAY_MS);
export const dayLabel = (day: number) => new Date(day * DAY_MS).toLocaleDateString('fr-FR', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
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
    purchaseId: z.string().uuid().optional(),
    start: dayNumber,
    cycleDays: z.union([z.literal(PREVIOUS_DAYS), z.literal(DAYS_REQUIRED)]).optional(),
    completed: z.array(dayNumber).max(365), // Retain full histories written under the former annual rule.
  }).transform(run => ({
    ...run,
    // Older records have no version. Never reopen an exercise that already finished.
    cycleDays: run.cycleDays ?? (run.completed.length >= PREVIOUS_DAYS ? PREVIOUS_DAYS : DAYS_REQUIRED),
  }))),
});
export type Simulation = z.infer<typeof schema>;

export function readSimulation(raw: string | null): Simulation {
  if (!raw) return { runs: [] };
  const saved = schema.parse(JSON.parse(raw));
  const lastByRobot = new Map<number, number>();
  for (const run of saved.runs) {
    run.completed.sort((a, b) => a - b);
    if (run.start <= (lastByRobot.get(run.robotId) ?? -1) ||
        run.completed.some((d, i) => d < run.start || d === run.completed[i - 1])) {
      throw new Error('Historique invalide');
    }
    lastByRobot.set(run.robotId, run.completed.at(-1) ?? run.start);
  }
  return saved;
}

// Only the robot's own validated UTC days count. A quiz never enters this calculation.
export function portfolio(state: Simulation, day: number) {
  // In older histories an incomplete annual cycle may already have a successor.
  const lastByRobot = new Map<number, number>();
  const replaced = new Map<number, number>();
  state.runs.forEach((run, index) => {
    if (run.start > day) return;
    const earlier = lastByRobot.get(run.robotId);
    if (earlier !== undefined) replaced.set(earlier, run.start);
    lastByRobot.set(run.robotId, index);
  });
  return state.runs.map((run, index) => {
    const robot = ROBOTS.find(item => item.id === run.robotId)!;
    const history = run.completed.filter(d => d <= day);
    const completed = history.slice(0, run.cycleDays);
    const finishedOn = completed[run.cycleDays - 1] ?? null;
    const archived = finishedOn === null && replaced.has(index);
    const active = run.start <= day && finishedOn === null && !archived;
    const done = completed.includes(day);
    const until = finishedOn ?? replaced.get(index) ?? day;
    const missed = Math.max(0, until - run.start - completed.filter(d => d < until).length);
    const points = exerciseScore(robot.capital, completed.length, run.cycleDays);
    return { ...run, robot, completed, history, finishedOn, archived, active, done, missed, points,
      remaining: run.cycleDays - completed.length, pointsLeft: robot.capital - points };
  });
}

export type SimulationAction =
  | { type: 'activate'; id: number; purchaseId?: string }
  | { type: 'replay'; id: number; sessionDay: number };

export function updateSimulation(state: Simulation, action: SimulationAction, day: number): Simulation {
  const current = state.runs.filter(run => run.robotId === action.id).at(-1);
  if (action.type === 'activate') {
    if (!ROBOTS.some(robot => robot.id === action.id)) return state;
    // Starting a new exercise is explicit and cannot award a second session on the same day.
    if (current?.purchaseId && (current.completed.length < current.cycleDays || current.completed.some(d => d >= day))) return state;
    if (!action.purchaseId && current && (current.completed.length < current.cycleDays || current.completed.some(d => d >= day))) return state;
    return { ...state, runs: [...state.runs, { robotId: action.id, purchaseId: action.purchaseId, start: day, cycleDays: DAYS_REQUIRED, completed: [] }] };
  }
  if (!current || current.start > day || action.sessionDay !== day - 1 ||
      current.completed.length >= current.cycleDays || current.completed.some(d => d >= day)) return state;
  return {
    ...state,
    runs: state.runs.map(run => run === current ? { ...run, completed: [...run.completed, day] } : run),
  };
}
