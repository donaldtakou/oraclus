import { useEffect, useRef, useState } from 'react';

export type MarketCandle = {
  openTime: number;
  closeTime: number;
  close: number;
  isClosed: boolean;
};

export type MarketPair = {
  symbol: string;
  base: string;
  name: string;
};

export type LiveQuote = MarketPair & {
  price: number | null;
  candles: MarketCandle[];
};

export type MarketConnection = 'connecting' | 'live' | 'stale' | 'reconnecting';

export const MARKET_PAIRS: MarketPair[] = [
  { symbol: 'BTCUSDT', base: 'BTC', name: 'Bitcoin' },
  { symbol: 'ETHUSDT', base: 'ETH', name: 'Ethereum' },
  { symbol: 'BNBUSDT', base: 'BNB', name: 'BNB' },
  { symbol: 'SOLUSDT', base: 'SOL', name: 'Solana' },
];

const HISTORY_LIMIT = 120;
const STREAM_ROOT = 'wss://data-stream.binance.vision/stream?streams=';

function appendCandle(candles: MarketCandle[], candle: MarketCandle) {
  const existingIndex = candles.findIndex(item => item.openTime === candle.openTime);
  if (existingIndex >= 0) {
    const updated = [...candles];
    updated[existingIndex] = candle;
    return updated;
  }
  return [...candles, candle].sort((a, b) => a.openTime - b.openTime).slice(-HISTORY_LIMIT);
}

function initialQuotes(): Record<string, LiveQuote> {
  return Object.fromEntries(MARKET_PAIRS.map(pair => [pair.symbol, { ...pair, price: null, candles: [] }]));
}

export function useLiveMarket() {
  const [quotes, setQuotes] = useState<Record<string, LiveQuote>>(initialQuotes);
  const [connection, setConnection] = useState<MarketConnection>('connecting');
  const [lastUpdate, setLastUpdate] = useState<number | null>(null);
  const lastUpdateRef = useRef<number | null>(null);

  useEffect(() => {
    let disposed = false;
    let socket: WebSocket | null = null;
    let retryTimer: number | undefined;
    let attempt = 0;

    const loadHistory = async () => {
      await Promise.all(MARKET_PAIRS.map(async pair => {
        try {
          const query = new URLSearchParams({ symbol: pair.symbol, interval: '1m', limit: String(HISTORY_LIMIT) });
          const response = await fetch(`https://data-api.binance.vision/api/v3/klines?${query}`);
          if (!response.ok) throw new Error(`Market history request failed: ${response.status}`);
          const rows: unknown = await response.json();
          if (disposed || !Array.isArray(rows)) return;

          const candles: MarketCandle[] = rows.flatMap((row: unknown) => {
            if (!Array.isArray(row) || row.length < 7) return [];
            const openTime = Number(row[0]);
            const close = Number(row[4]);
            const closeTime = Number(row[6]);
            if (!Number.isFinite(openTime) || !Number.isFinite(close) || !Number.isFinite(closeTime)) return [];
            return [{ openTime, closeTime, close, isClosed: closeTime < Date.now() }];
          });

          setQuotes(current => {
            const existing = current[pair.symbol];
            const merged = new Map(candles.map(candle => [candle.openTime, candle]));
            existing.candles.forEach(candle => merged.set(candle.openTime, candle));
            const history = [...merged.values()].sort((a, b) => a.openTime - b.openTime).slice(-HISTORY_LIMIT);
            return { ...current, [pair.symbol]: { ...existing, candles: history, price: existing.price ?? history.at(-1)?.close ?? null } };
          });
        } catch {
          // Keep the socket active; quotes will populate as soon as its first kline arrives.
        }
      }));
    };

    const connect = () => {
      if (disposed) return;
      setConnection(attempt === 0 ? 'connecting' : 'reconnecting');
      const streams = MARKET_PAIRS.map(pair => `${pair.symbol.toLowerCase()}@kline_1m`).join('/');
      socket = new WebSocket(`${STREAM_ROOT}${streams}`);

      socket.onopen = () => {
        attempt = 0;
        setConnection('live');
      };

      socket.onmessage = event => {
        try {
          const message = JSON.parse(String(event.data)) as {
            data?: { s?: string; k?: { t?: number; T?: number; c?: string; x?: boolean } };
          };
          const symbol = message.data?.s;
          const kline = message.data?.k;
          if (!symbol || !kline) return;

          const openTime = Number(kline.t);
          const closeTime = Number(kline.T);
          const price = Number(kline.c);
          if (![openTime, closeTime, price].every(Number.isFinite)) return;

          const candle = { openTime, closeTime, close: price, isClosed: Boolean(kline.x) };
          setQuotes(current => {
            const quote = current[symbol];
            if (!quote) return current;
            return { ...current, [symbol]: { ...quote, price, candles: appendCandle(quote.candles, candle) } };
          });
          const now = Date.now();
          lastUpdateRef.current = now;
          setLastUpdate(now);
          setConnection('live');
        } catch {
          // Ignore malformed messages and preserve the last known market state.
        }
      };

      socket.onerror = () => socket?.close();
      socket.onclose = () => {
        if (disposed) return;
        setConnection('reconnecting');
        attempt += 1;
        retryTimer = window.setTimeout(connect, Math.min(1000 * 2 ** Math.min(attempt, 5), 20_000));
      };
    };

    void loadHistory();
    connect();
    const watchdog = window.setInterval(() => {
      if (lastUpdateRef.current !== null && Date.now() - lastUpdateRef.current > 20_000) {
        setConnection('stale');
        if (socket?.readyState === WebSocket.OPEN) socket.close();
      }
    }, 5_000);

    return () => {
      disposed = true;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      if (watchdog !== undefined) window.clearInterval(watchdog);
      socket?.close();
    };
  }, []);

  return { quotes: MARKET_PAIRS.map(pair => quotes[pair.symbol]), connection, lastUpdate };
}
