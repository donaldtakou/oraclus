import type { MarketCandle } from '@/hooks/useLiveMarket';

export type PaperSignal = 'BUY' | 'SELL' | 'WAIT';

export type EmaSignal = {
  action: PaperSignal;
  fast: number | null;
  slow: number | null;
};

const FAST_PERIOD = 5;
const SLOW_PERIOD = 13;

function ema(values: number[], period: number) {
  if (values.length < period) return null;
  const smoothing = 2 / (period + 1);
  return values.slice(1).reduce((previous, value) => previous + (value - previous) * smoothing, values[0]);
}

/** Closed-candle EMA crossover signal for the paper-trading bot. */
export function getEmaSignal(candles: MarketCandle[]): EmaSignal {
  const closes = candles.filter(candle => candle.isClosed).map(candle => candle.close);
  if (closes.length < SLOW_PERIOD + 1) return { action: 'WAIT', fast: null, slow: null };

  const previous = closes.slice(0, -1);
  const fastBefore = ema(previous, FAST_PERIOD);
  const slowBefore = ema(previous, SLOW_PERIOD);
  const fast = ema(closes, FAST_PERIOD);
  const slow = ema(closes, SLOW_PERIOD);
  if (fastBefore === null || slowBefore === null || fast === null || slow === null) {
    return { action: 'WAIT', fast, slow };
  }

  if (fastBefore <= slowBefore && fast > slow) return { action: 'BUY', fast, slow };
  if (fastBefore >= slowBefore && fast < slow) return { action: 'SELL', fast, slow };
  return { action: 'WAIT', fast, slow };
}
