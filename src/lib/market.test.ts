import { describe, expect, it } from 'vitest';
import { formatPrice, mergeCandles, readCandle, readTicker } from './market';

const start = 1_800_000_000_000;
const candle = (time: number, close: number, observedAt: number, closed = false) =>
  readCandle([time, '11', '13', '9', String(close), '50.75', time + 59_999], observedAt, closed)!;

describe('Binance Spot market data', () => {
  it('uses quote volume and the rolling 24 hour change from both transports', () => {
    const rest = readTicker({ lastPrice: '11', highPrice: '14', lowPrice: '10', quoteVolume: '150', volume: '12', priceChangePercent: '-5.124', closeTime: start });
    const stream = readTicker({ c: '11', h: '14', l: '10', q: '150', v: '12', P: '-5.124', E: start });
    expect(rest).toEqual({ price: 11, high: 14, low: 10, volume: 150, change: -5.124, time: start });
    expect(stream).toEqual(rest);
  });

  it('rejects invalid prices and missing volumes instead of drawing zeros', () => {
    expect(readTicker({ c: '10', h: '12', l: '11', q: '100', P: '3', E: start })).toBeNull();
    expect(readCandle([start, '11', '12', '9', '13', '100', start + 59999], start)).toBeNull();
    expect(readCandle([start, '11', '12', '9', '10', null, start + 59999], start)).toBeNull();
    expect(readCandle([], start)).toBeNull();
    expect(formatPrice(null)).toBe('—');
    expect(formatPrice(0.05025, 5)).toBe('0,05025');
  });

  it('preserves fresh stream data against delayed history and late open candles', () => {
    const tick = candle(start, 12, start + 20_000);
    expect(mergeCandles([tick], [candle(start, 11, start)], 120)).toEqual([tick]);
    const closed = candle(start, 10, start + 60_000, true);
    const afterClose = mergeCandles([tick], [closed], 120);
    expect(mergeCandles(afterClose, [candle(start, 11, start + 61_000)], 120)).toEqual([closed]);
  });

  it('backfills missing candles, sorts them and retains the requested window', () => {
    const recent = candle(start + 120_000, 10, start + 121_000);
    const middle = candle(start + 60_000, 11, start + 120_000, true);
    const old = candle(start, 12, start + 61_000, true);
    expect(mergeCandles([old, recent], [middle, old], 2)).toEqual([middle, recent]);
  });
});
