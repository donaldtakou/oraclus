import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowRight, Bot, Cpu, Gift, Info, Pause, Play, Radio,
  TrendingDown, TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import BottomNavigation from '@/components/BottomNavigation';
import { Workspace } from '@/components/app/Workspace';
import { MARKET_PAIRS, useLiveMarket, type LiveQuote } from '@/hooks/useLiveMarket';
import { getEmaSignal } from '@/lib/paper-trading';
import { isHolidaySeason } from '@/lib/seasonal';

type Period = '1H' | '2H';
type PaperPosition = { symbol: string; entryPrice: number; quantity: number; openedAt: number };
type PaperState = { positions: Record<string, PaperPosition>; realizedPnl: number; closedTrades: number };

const PAPER_STAKE_USDT = 100;
const periods: Record<Period, number> = { '1H': 60, '2H': 120 };

const formatPrice = (value: number | null) => value === null
  ? '—'
  : new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const formatPnl = (value: number) => `${value > 0 ? '+' : ''}${formatPrice(value)} USDT`;

function chartGeometry(values: number[]) {
  if (values.length < 2) return { line: '', area: '' };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, Math.abs(max) * 0.0001, 0.0001);
  const points = values.map((value, index) => ({
    x: 12 + (index / (values.length - 1)) * 776,
    y: 268 - ((value - min) / span) * 236,
  }));
  return {
    line: points.map(point => `${point.x},${point.y}`).join(' '),
    area: `M ${points[0].x} ${points[0].y} L ${points.map(point => `${point.x} ${point.y}`).join(' L ')} L ${points[points.length - 1].x} 280 L ${points[0].x} 280 Z`,
  };
}

function minuteChange(quote: LiveQuote) {
  const closed = quote.candles.filter(candle => candle.isClosed);
  const previousClose = closed.at(-1)?.close;
  if (!quote.price || !previousClose) return null;
  return ((quote.price - previousClose) / previousClose) * 100;
}

function connectionLabel(connection: string) {
  if (connection === 'live') return 'Flux en direct';
  if (connection === 'stale') return 'Flux momentanément interrompu';
  if (connection === 'reconnecting') return 'Reconnexion au marché…';
  return 'Connexion au marché…';
}

const Market = () => {
  const { quotes, connection, lastUpdate } = useLiveMarket();
  const [selectedSymbol, setSelectedSymbol] = useState(MARKET_PAIRS[0].symbol);
  const [period, setPeriod] = useState<Period>('1H');
  const [botRunning, setBotRunning] = useState(false);
  const [paperState, setPaperState] = useState<PaperState>({ positions: {}, realizedPnl: 0, closedTrades: 0 });
  const processedCandle = useRef<Record<string, number>>({});
  const selectedQuote = quotes.find(quote => quote.symbol === selectedSymbol) ?? quotes[0];
  const geometry = useMemo(() => {
    if (!selectedQuote) return chartGeometry([]);
    return chartGeometry(selectedQuote.candles.slice(-periods[period]).map(candle => candle.close));
  }, [selectedQuote, period]);

  useEffect(() => {
    if (!botRunning) return;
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
  }, [botRunning, quotes]);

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
    <>
      <Workspace kicker="Marché crypto" title="Marché en temps réel" intro="Cours spot en direct et robot de trading en simulation, alimentés par les chandelles BTC, ETH, BNB et SOL.">
        <section className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-border bg-card px-4 py-3" aria-live="polite">
          <div className="flex items-center gap-3">
            <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${connection === 'live' ? 'bg-success' : connection === 'stale' ? 'bg-warning' : 'bg-muted-foreground'}`} />
            <div>
              <p className="text-sm font-semibold">{connectionLabel(connection)}</p>
              <p className="text-xs text-muted-foreground">Binance Spot · chandelles 1 minute · USDT</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Radio className="h-4 w-4" />
            {lastUpdate ? `Dernière mise à jour ${new Date(lastUpdate).toLocaleTimeString('fr-FR')}` : 'Chargement des cours…'}
          </div>
        </section>

        {isHolidaySeason() && (
          <Link to="/redeem" className="mb-6 flex items-center justify-between gap-4 border border-border bg-secondary/60 px-4 py-3 text-sm transition-colors hover:bg-secondary">
            <span className="flex items-center gap-2 font-medium"><Gift className="h-4 w-4 text-primary" />Découvrez les codes cadeaux de la saison</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
          </Link>
        )}

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {quotes.map(quote => {
            const change = minuteChange(quote);
            const positive = (change ?? 0) >= 0;
            const active = quote.symbol === selectedSymbol;
            const signal = getEmaSignal(quote.candles).action;
            return (
              <button key={quote.symbol} type="button" aria-pressed={active} onClick={() => setSelectedSymbol(quote.symbol)}
                className={`min-w-0 border p-4 text-left transition-colors ${active ? 'border-primary bg-card' : 'border-border bg-card hover:border-foreground/40'}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="font-display text-xs font-bold tracking-wide">{quote.base}/USDT</span>
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold ${change === null ? 'text-muted-foreground' : positive ? 'text-success' : 'text-destructive'}`}>
                    {change === null ? <Activity className="h-3.5 w-3.5" /> : positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                    {change === null ? '—' : `${positive ? '+' : ''}${change.toFixed(2)}%`}
                  </span>
                </span>
                <span className="mt-3 block font-display text-base font-semibold">{quote.name}</span>
                <span className="num mt-1 block text-lg font-semibold">{formatPrice(quote.price)} <span className="text-xs font-medium text-muted-foreground">USDT</span></span>
                <span className="mt-2 flex items-center justify-between gap-2 text-[10px] uppercase tracking-wide text-muted-foreground">
                  <span>Variation 1 min</span>
                  <span className={signal === 'BUY' ? 'font-bold text-success' : signal === 'SELL' ? 'font-bold text-destructive' : ''}>{signal === 'BUY' ? 'Signal achat' : signal === 'SELL' ? 'Signal vente' : 'En attente'}</span>
                </span>
              </button>
            );
          })}
        </div>

        <section className="mt-6 border border-border bg-card p-4 sm:p-6" aria-label={`Graphique de ${selectedQuote?.name ?? 'marché'}`}>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div>
              <p className="eyebrow">Cours spot · {selectedQuote?.symbol ?? ''}</p>
              <h2 className="mt-1 font-display text-2xl font-bold">{selectedQuote?.name ?? 'Marché'} <span className="text-sm font-medium text-muted-foreground">/USDT</span></h2>
              <p className="num mt-2 text-3xl font-semibold">{formatPrice(selectedQuote?.price ?? null)} <span className="text-xs font-normal text-muted-foreground">USDT</span></p>
            </div>
            <div className="flex gap-1 border border-border p-1" role="group" aria-label="Période du graphique">
              {(Object.keys(periods) as Period[]).map(item => <button key={item} type="button" aria-pressed={period === item} onClick={() => setPeriod(item)} className={`min-h-9 min-w-12 px-3 text-sm font-semibold ${period === item ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'}`}>{item}</button>)}
            </div>
          </div>
          <div className="mt-5 border-y border-border py-4">
            {geometry.line ? (
              <svg viewBox="0 0 800 300" preserveAspectRatio="none" role="img" aria-label={`Graphique ${selectedQuote?.name ?? ''} sur ${period}`} className="h-56 w-full sm:h-72">
                {[40, 100, 160, 220, 280].map(y => <line key={y} x1="0" x2="800" y1={y} y2={y} stroke="hsl(var(--border))" strokeWidth="1" />)}
                <path d={geometry.area} fill="hsl(var(--primary) / 0.08)" />
                <polyline points={geometry.line} fill="none" stroke="hsl(var(--primary))" strokeWidth="3" vectorEffect="non-scaling-stroke" />
              </svg>
            ) : (
              <div className="flex h-56 items-center justify-center text-sm text-muted-foreground">Récupération de l’historique du marché…</div>
            )}
            <div className="mt-2 flex justify-between text-[10px] text-muted-foreground"><span>Il y a {period.toLowerCase()}</span><span>Source : Binance Spot</span><span>Maintenant</span></div>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><Info className="mt-0.5 h-4 w-4 shrink-0" />Les prix affichés sont des cours de marché publics. Les signaux et résultats du robot ci-dessous restent fictifs : aucun ordre réel n’est envoyé et aucun solde ORACLYS n’est modifié.</p>
        </section>

        <section className="mt-6 border border-border bg-foreground p-5 text-background sm:p-6" aria-labelledby="paper-bot-title">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-background/20 bg-background/10"><Bot className="h-5 w-5 text-[hsl(var(--festive-gold))]" /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[hsl(var(--festive-gold))]">Robot de trading · Mode papier</p>
                <h2 id="paper-bot-title" className="mt-1 font-display text-xl font-bold">Momentum EMA 5 / 13</h2>
                <p className="mt-1 max-w-2xl text-sm text-background/70">Le robot observe les chandelles clôturées et simule une position de 100 USDT par paire sur un croisement de moyennes mobiles.</p>
              </div>
            </div>
            <button type="button" onClick={botRunning ? stopBot : startBot} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 bg-background px-4 text-sm font-semibold text-foreground hover:bg-background/90">
              {botRunning ? <><Pause className="h-4 w-4" /> Arrêter et clôturer</> : <><Play className="h-4 w-4" /> Démarrer la simulation</>}
            </button>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="border border-background/15 px-3 py-3"><p className="text-xs text-background/65">État</p><p className="mt-1 font-semibold">{botRunning ? 'Actif · simulation' : 'En pause'}</p></div>
            <div className="border border-background/15 px-3 py-3"><p className="text-xs text-background/65">Positions papier</p><p className="num mt-1 font-semibold">{Object.keys(paperState.positions).length}</p></div>
            <div className="border border-background/15 px-3 py-3"><p className="text-xs text-background/65">P&L clôturé</p><p className={`num mt-1 font-semibold ${paperState.realizedPnl >= 0 ? 'text-[hsl(var(--festive-gold))]' : 'text-red-300'}`}>{formatPnl(paperState.realizedPnl)}</p></div>
            <div className="border border-background/15 px-3 py-3"><p className="text-xs text-background/65">P&L ouvert · {paperState.closedTrades} clôturées</p><p className={`num mt-1 font-semibold ${openPnl >= 0 ? 'text-[hsl(var(--festive-gold))]' : 'text-red-300'}`}>{formatPnl(openPnl)}</p></div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-background/65">
            <span className="inline-flex items-center gap-1.5"><Cpu className="h-3.5 w-3.5" /> Signal sur clôture 1 min</span>
            <span>Entrée sur croisement haussier</span>
            <span>Sortie sur croisement baissier ou arrêt</span>
            <span>Historique de simulation conservé dans cette session seulement</span>
          </div>

          {Object.keys(paperState.positions).length > 0 && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {Object.values(paperState.positions).map(position => {
                const current = quotes.find(quote => quote.symbol === position.symbol)?.price ?? position.entryPrice;
                const pnl = (current - position.entryPrice) * position.quantity;
                return <div key={position.symbol} className="flex flex-wrap items-center justify-between gap-3 border border-background/15 px-3 py-2 text-sm">
                  <span className="font-semibold">{position.symbol}</span>
                  <span className="text-background/70">Entrée {formatPrice(position.entryPrice)} USDT</span>
                  <span className={`num font-semibold ${pnl >= 0 ? 'text-[hsl(var(--festive-gold))]' : 'text-red-300'}`}>{formatPnl(pnl)}</span>
                </div>;
              })}
            </div>
          )}
        </section>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="border border-border bg-card p-5">
            <p className="eyebrow">Robots ORACLYS</p>
            <h2 className="mt-2 font-display text-lg font-semibold">Consultez les machines et leurs prix</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Le catalogue présente les robots de minage disponibles. Leur prix et les conditions de plan restent distincts de la simulation de trading.</p>
          </div>
          <div className="flex flex-col items-start justify-between gap-4 border border-border bg-secondary/40 p-5 sm:flex-row sm:items-center">
            <div><p className="eyebrow">Catalogue ORACLYS</p><h2 className="mt-2 font-display text-lg font-semibold">Voir les robots de minage</h2></div>
            <Link to="/plans" className="btn-primary shrink-0">Voir les prix <ArrowRight className="h-4 w-4" /></Link>
          </div>
        </div>
      </Workspace>
      <BottomNavigation />
    </>
  );
};

export default Market;
