import { useEffect, useRef, useState } from 'react';
import { Bot, Play, Square } from 'lucide-react';
import { getEmaSignal } from '@/lib/paper-trading';
import { formatPrice, type LiveQuote } from '@/lib/market';

type PaperPosition = { symbol: string; entryPrice: number; quantity: number; openedAt: number };
type PaperState = { positions: Record<string, PaperPosition>; realizedPnl: number; closedTrades: number };

const PAPER_STAKE_USDT = 100;

const formatPnl = (value: number) => `${value > 0 ? '+' : ''}${formatPrice(value)} USDT`;

export default function PaperTrading({ quotes }: { quotes: LiveQuote[] }) {
  const [botRunning, setBotRunning] = useState(false);
  const [paperState, setPaperState] = useState<PaperState>({ positions: {}, realizedPnl: 0, closedTrades: 0 });
  const processedCandle = useRef<Record<string, number>>({});

  const ready = quotes.every(quote => quote.fresh && quote.candles.length > 14);
  useEffect(() => {
    if (!botRunning || !ready) return;
    quotes.forEach(quote => {
      const closed = quote.candles.filter(candle => candle.isClosed);
      const candle = closed.at(-1);
      if (!candle || processedCandle.current[quote.symbol] === candle.openTime) return;
      processedCandle.current[quote.symbol] = candle.openTime;

      const signal = getEmaSignal(quote.candles).action;
      if (signal === 'WAIT') return;
      setPaperState(previous => {
        const position = previous.positions[quote.symbol];
        if (signal === 'BUY' && !position) {
          return {
            ...previous,
            positions: {
              ...previous.positions,
              [quote.symbol]: {
                symbol: quote.symbol,
                entryPrice: candle.close,
                quantity: PAPER_STAKE_USDT / candle.close,
                openedAt: candle.closeTime,
              },
            },
          };
        }
        if (signal === 'SELL' && position) {
          const realized = (candle.close - position.entryPrice) * position.quantity;
          const positions = { ...previous.positions };
          delete positions[quote.symbol];
          return { ...previous, positions, realizedPnl: previous.realizedPnl + realized, closedTrades: previous.closedTrades + 1 };
        }
        return previous;
      });
    });
  }, [botRunning, ready, quotes]);

  const openPnl = Object.values(paperState.positions).reduce((total, position) => {
    const currentPrice = quotes.find(quote => quote.symbol === position.symbol)?.price ?? position.entryPrice;
    return total + (currentPrice - position.entryPrice) * position.quantity;
  }, 0);

  const startBot = () => {
    quotes.forEach(quote => {
      const latestClosed = quote.candles.filter(candle => candle.isClosed).at(-1);
      if (latestClosed) processedCandle.current[quote.symbol] = latestClosed.openTime;
    });
    setBotRunning(true);
  };

  const stopBot = () => {
    setBotRunning(false);
    setPaperState(previous => {
      const positions = Object.values(previous.positions);
      const pnlAtStop = positions.reduce((total, position) => {
        const currentPrice = quotes.find(quote => quote.symbol === position.symbol)?.price ?? position.entryPrice;
        return total + (currentPrice - position.entryPrice) * position.quantity;
      }, 0);
      return { positions: {}, realizedPnl: previous.realizedPnl + pnlAtStop, closedTrades: previous.closedTrades + positions.length };
    });
  };

  return (
    <section className="mt-5 rounded-md bg-foreground p-5 text-background sm:p-6" aria-labelledby="paper-bot-title">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="flex flex-1 gap-4">
          <Bot className="hidden h-7 w-7 shrink-0 text-[hsl(var(--festive-gold))] sm:block" />
          <div>
            <h2 id="paper-bot-title" className="font-display text-lg font-semibold">Simulateur de trading</h2>
            <p className="mt-1 text-sm leading-relaxed text-background/75">Le robot suit les moyennes mobiles EMA 5 et 13 sur BTC, ETH, BNB et SOL. Il utilise 100 USDT fictifs par paire. Aucun ordre réel, aucun impact sur votre solde.</p>
          </div>
        </div>
        <button type="button" onClick={botRunning ? stopBot : startBot} disabled={!ready && !botRunning}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-sm bg-background px-4 text-sm font-semibold text-foreground hover:bg-background/90 disabled:opacity-60">
          {botRunning ? <><Square size={15} /> Arrêter et clôturer</> : <><Play size={16} /> {ready ? 'Démarrer la simulation' : 'En attente des cours'}</>}
        </button>
      </div>
      {(botRunning || paperState.closedTrades > 0) && (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-background/20 pt-4 sm:grid-cols-4">
            {[
              ['État', botRunning ? ready ? 'En simulation' : 'Cours indisponibles' : 'Arrêté'],
              ['Positions ouvertes', Object.keys(paperState.positions).length],
              ['Résultat en cours', formatPnl(openPnl)],
              [`Résultat réalisé · ${paperState.closedTrades} clôturées`, formatPnl(paperState.realizedPnl)],
            ].map(([label,value]) => <div key={label}><dt className="text-xs text-background/70">{label}</dt><dd className="num mt-1 text-sm font-semibold">{value}</dd></div>)}
          </dl>
          <p className="mt-4 text-xs text-background/70">Calcul à la clôture de chaque minute. L’arrêt clôture les positions au dernier cours connu. Quitter cette page efface la simulation.</p>
          {Object.keys(paperState.positions).length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {Object.values(paperState.positions).map(position => {
                const current = quotes.find(quote => quote.symbol === position.symbol)?.price ?? position.entryPrice;
                const pnl = (current - position.entryPrice) * position.quantity;
                return <div key={position.symbol} className="flex flex-wrap items-center justify-between gap-3 border border-background/15 px-3 py-2 text-sm">
                  <span className="font-semibold">{position.symbol}</span>
                  <span className="text-background/70">Entrée {formatPrice(position.entryPrice)} USDT</span>
                  <span className={`num font-semibold ${pnl >= 0 ? 'text-[hsl(var(--festive-gold))]' : 'text-background'}`}>{formatPnl(pnl)}</span>
                </div>;
              })}
            </div>
          )}

        </>
      )}
    </section>
  );
}
