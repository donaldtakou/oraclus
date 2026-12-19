import { useEffect, useMemo, useState } from 'react';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  MARKET_PAIRS, PERIODS, loadMarketRows, mergeCandles, readCandle, readTicker,
  type Interval, type LiveQuote, type MarketCandle, type Period, type Ticker,
} from '@/lib/market';

const streams = MARKET_PAIRS.flatMap(({ symbol }) => [symbol.toLowerCase() + '@ticker', symbol.toLowerCase() + '@kline_1m']);
const tickerQuery = 'ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(MARKET_PAIRS.map(p => p.symbol)));
const historyKey = (symbol: string, interval: Interval) => ['market', symbol, interval] as const;
const historyLimits: Record<Interval, number> = { '1m': 120, '15m': 96, '1h': 168, '6h': 120 };
const FRESH_MS = 20_000;

async function loadTickers(signal: AbortSignal) {
  const rows = await loadMarketRows(tickerQuery, signal);
  const prices: Record<string, Ticker> = {};
  for (const row of rows) {
    if (!row || typeof row !== 'object' || !('symbol' in row) || typeof row.symbol !== 'string') continue;
    const ticker = readTicker(row);
    if (ticker) prices[row.symbol] = ticker;
  }
  if (!Object.keys(prices).length) throw new Error('Cours indisponibles');
  return prices;
}

function historyQuery(symbol: string, interval: Interval, live: boolean) {
  const limit = historyLimits[interval];
  return {
    queryKey: historyKey(symbol, interval),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const now = Date.now();
      const rows = await loadMarketRows(`klines?symbol=${symbol}&interval=${interval}&limit=${limit}`, signal);
      const candles = rows.map(row => readCandle(row, now)).filter((row): row is MarketCandle => !!row);
      if (candles.length < 2) throw new Error('Historique incomplet');
      return candles;
    },
    structuralSharing: (old: unknown, next: unknown) =>
      mergeCandles((old as MarketCandle[]) ?? [], next as MarketCandle[], limit),
    refetchInterval: live ? 60_000 : 15_000,
    staleTime: 5_000,
    retry: 1,
  };
}

export function useLiveMarket(symbol: string, period: Period) {
  const cache = useQueryClient();
  const { interval, count } = PERIODS[period];
  const [currentTime, setCurrentTime] = useState(Date.now);
  const [feed, setFeed] = useState<Record<string, Ticker>>({});
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const live = !!socket && currentTime - (feed[symbol]?.time ?? 0) < FRESH_MS;
  const snapshot = useQuery({
    queryKey: ['market', 'tickers'], queryFn: ({ signal }) => loadTickers(signal),
    refetchInterval: live ? 60_000 : 10_000, retry: 1,
  });
  const histories = useQueries({ queries: [
    ...MARKET_PAIRS.map(pair => historyQuery(pair.symbol, '1m', live)),
    ...(interval === '1m' ? [] : [historyQuery(symbol, interval, live)]),
  ] });

  useEffect(() => {
    let stopped = false;
    let connection: WebSocket | undefined;
    let timer: number | undefined;
    let attempt = 0;
    let lastMessage = Date.now();
    function retry() {
      if (stopped) return;
      setSocket(null);
      timer = window.setTimeout(connect, Math.min(1000 * 2 ** ++attempt, 30_000));
    }
    function connect() {
      if (stopped) return;
      lastMessage = Date.now();
      let ws: WebSocket;
      try {
        ws = new WebSocket('wss://data-stream.binance.vision/stream?streams=' + streams.join('/'));
      } catch {
        retry();
        return;
      }
      connection = ws;
      ws.onopen = () => {
        if (stopped) return;
        setSocket(ws);
        if (attempt) void cache.invalidateQueries({ queryKey: ['market'] });
      };
      ws.onmessage = ({ data }) => {
        if (stopped) return;
        let event;
        try { event = JSON.parse(data).data; } catch { return; }
        if (!event || !MARKET_PAIRS.some(pair => pair.symbol === event.s)) return;
        if (event.e === '24hrTicker') {
          const ticker = readTicker(event);
          if (!ticker) return;
          lastMessage = Date.now();
          attempt = 0;
          setFeed(old => old[event.s]?.time >= ticker.time ? old : { ...old, [event.s]: ticker });
        } else if (event.e === 'kline') {
          const k = event.k;
          if (!k || !Object.prototype.hasOwnProperty.call(historyLimits, k.i) || typeof k.x !== 'boolean') return;
          const candle = readCandle([k.t, k.o, k.h, k.l, k.c, k.v, k.T], event.E, k.x);
          if (!candle) return;
          // The query's merge function combines the update with the loaded window.
          cache.setQueryData<MarketCandle[]>(historyKey(event.s, k.i), old => old ? [candle] : undefined);
        }
      };
      ws.onerror = () => ws.close();
      ws.onclose = retry;
    }
    connect();
    const watchdog = window.setInterval(() => {
      const now = Date.now();
      setCurrentTime(now);
      if (now - lastMessage > FRESH_MS && connection && connection.readyState < WebSocket.CLOSING) connection.close();
    }, 3000);
    return () => {
      stopped = true;
      window.clearInterval(watchdog);
      window.clearTimeout(timer);
      connection?.close();
    };
  }, [cache]);

  // Keep the one-minute streams for the simulator independent of the displayed range.
  useEffect(() => {
    if (interval === '1m' || socket?.readyState !== WebSocket.OPEN) return;
    const params = [symbol.toLowerCase() + '@kline_' + interval];
    socket.send(JSON.stringify({ method: 'SUBSCRIBE', params, id: 1 }));
    return () => {
      if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ method: 'UNSUBSCRIBE', params, id: 2 }));
    };
  }, [socket, symbol, interval]);

  const quotes: LiveQuote[] = MARKET_PAIRS.map((pair, i) => {
    const saved = snapshot.data?.[pair.symbol];
    const current = feed[pair.symbol];
    const ticker = (current?.time ?? 0) >= (saved?.time ?? 0) ? current : saved;
    const candles = histories[i].data ?? [];
    return {
      ...pair, ticker, candles, price: ticker?.price ?? candles.at(-1)?.close ?? null,
      fresh: !!ticker && currentTime - ticker.time < FRESH_MS,
    };
  });
  const selected = quotes.find(q => q.symbol === symbol)!;
  const history = interval === '1m' ? histories[quotes.indexOf(selected)] : histories.at(-1)!;
  const candles = useMemo(() => history.data?.slice(-count) ?? [], [history.data, count]);
  const connection = live ? 'live' : selected.fresh ? 'snapshot' : !selected.ticker && snapshot.isPending ? 'connecting' : 'stale';
  const refresh = () => cache.invalidateQueries({ queryKey: ['market'] });
  return { quotes, selected, connection, refresh, candles, history, refreshing: snapshot.isFetching };
}
