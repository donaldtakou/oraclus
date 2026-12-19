export const MARKET_PAIRS = [
  { symbol: 'BTCUSDT', base: 'BTC', name: 'Bitcoin', decimals: 2 },
  { symbol: 'ETHUSDT', base: 'ETH', name: 'Ethereum', decimals: 2 },
  { symbol: 'BNBUSDT', base: 'BNB', name: 'BNB', decimals: 2 },
  { symbol: 'SOLUSDT', base: 'SOL', name: 'Solana', decimals: 2 },
  { symbol: 'XRPUSDT', base: 'XRP', name: 'XRP', decimals: 4 },
  { symbol: 'DOGEUSDT', base: 'DOGE', name: 'Dogecoin', decimals: 5 },
  { symbol: 'ADAUSDT', base: 'ADA', name: 'Cardano', decimals: 4 },
  { symbol: 'LINKUSDT', base: 'LINK', name: 'Chainlink', decimals: 3 },
];

export const PERIODS = {
  '1 h': { interval: '1m', count: 60 },
  '2 h': { interval: '1m', count: 120 },
  '24 h': { interval: '15m', count: 96 },
  '7 j': { interval: '1h', count: 168 },
  '30 j': { interval: '6h', count: 120 },
} as const;
export type Period = keyof typeof PERIODS;
export type Interval = typeof PERIODS[Period]['interval'];
export type MarketCandle = {
  openTime: number;
  closeTime: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  isClosed: boolean;
  observedAt: number;
};
export type Ticker = {
  price: number;
  change: number;
  high: number;
  low: number;
  volume: number;
  time: number;
};
export type LiveQuote = typeof MARKET_PAIRS[number] & {
  price: number | null;
  ticker?: Ticker;
  candles: MarketCandle[];
  fresh: boolean;
};

const API = 'https://data-api.binance.vision/api/v3/';

export async function loadMarketRows(path: string, signal?: AbortSignal): Promise<unknown[]> {
  const controller = new AbortController();
  const stop = () => controller.abort();
  const timer = setTimeout(stop, 10_000);
  if (signal?.aborted) stop();
  signal?.addEventListener('abort', stop, { once: true });
  try {
    const res = await fetch(API + path, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) throw new Error('Marché indisponible');
    const data = await res.json();
    if (!Array.isArray(data) || !data.length) throw new Error('Données indisponibles');
    return data;
  } finally {
    signal?.removeEventListener('abort', stop);
    clearTimeout(timer);
  }
}

function numeric(value: unknown) {
  if (typeof value === 'number') return value;
  return typeof value === 'string' && value.trim() ? Number(value) : NaN;
}

// Binance uses short names for the same fields in the 24hrTicker stream.
export function readTicker(data: Record<string, unknown>): Ticker | null {
  const price = numeric(data.lastPrice ?? data.c);
  const change = numeric(data.priceChangePercent ?? data.P);
  const high = numeric(data.highPrice ?? data.h);
  const low = numeric(data.lowPrice ?? data.l);
  const volume = numeric(data.quoteVolume ?? data.q);
  const time = numeric(data.closeTime ?? data.E);
  if (![price, change, high, low, volume, time].every(Number.isFinite) ||
      time <= 0 || low <= 0 || price < low || price > high || volume < 0) return null;
  return { price, change, high, low, volume, time };
}

export function readCandle(row: unknown, observedAt: number, closed?: boolean): MarketCandle | null {
  if (!Array.isArray(row) || row.length < 7) return null;
  const [openTime, open, high, low, close, volume, closeTime] = row.slice(0, 7).map(numeric);
  if (![openTime, open, high, low, close, volume, closeTime, observedAt].every(Number.isFinite) ||
      openTime <= 0 || openTime >= closeTime || low <= 0 || volume < 0 ||
      Math.min(open, close) < low || Math.max(open, close) > high) return null;
  return { openTime, open, high, low, close, volume, closeTime, observedAt, isClosed: closed ?? closeTime < observedAt };
}

// A late REST response must not replace a newer stream update or reopen a closed candle.
export function mergeCandles(previous: MarketCandle[], updates: MarketCandle[], limit: number) {
  const byTime = new Map(previous.map(candle => [candle.openTime, candle]));
  for (const next of updates) {
    const old = byTime.get(next.openTime);
    if (!old || (!old.isClosed && next.isClosed) ||
        (old.isClosed === next.isClosed && old.observedAt <= next.observedAt)) {
      byTime.set(next.openTime, next);
    }
  }
  return [...byTime.values()].sort((a, b) => a.openTime - b.openTime).slice(-limit);
}

const formatters = new Map<number, Intl.NumberFormat>();
export function formatPrice(value?: number | null, decimals = 2) {
  if (value == null) return '—';
  if (!formatters.has(decimals)) {
    formatters.set(decimals, new Intl.NumberFormat('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
  }
  return formatters.get(decimals)!.format(value);
}

export const formatVolume = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 2 }).format;
export const formatChange = (change?: number) => change == null ? '—' : (change > 0 ? '+' : '') + formatPrice(change) + ' %';
export function changeColor(value?: number) {
  return !value ? 'text-muted-foreground' : value > 0 ? 'text-success' : 'text-primary';
}
