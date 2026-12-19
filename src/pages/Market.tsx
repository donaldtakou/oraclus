import { useRef, useState } from 'react';
import { ArrowRight, ChartCandlestick, ChartLine, ChevronDown, Gift, RefreshCw, WifiOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import PublicHeader from '@/components/PublicHeader';
import BottomNavigation from '@/components/BottomNavigation';
import PriceChart from '@/components/market/PriceChart';
import MarketList from '@/components/market/MarketList';
import PaperTrading from '@/components/market/PaperTrading';
import { useAuth } from '@/hooks/useAuth';
import { useLiveMarket } from '@/hooks/useLiveMarket';
import { changeColor, formatChange, formatPrice, formatVolume, MARKET_PAIRS, PERIODS, type Period } from '@/lib/market';
import { isHolidaySeason } from '@/lib/seasonal';

const labels = { live: 'En direct', snapshot: 'Actualisation périodique', stale: 'Flux interrompu', connecting: 'Connexion…' };
const botSymbols = new Set(['BTCUSDT', 'ETHUSDT', 'BNBUSDT', 'SOLUSDT']);

export default function Market() {
  const { user } = useAuth();
  const panel = useRef<HTMLElement>(null);
  const [symbol, setSymbol] = useState(MARKET_PAIRS[0].symbol);
  const [period, setPeriod] = useState<Period>('24 h');
  const [line, setLine] = useState(false);
  const { quotes, selected, connection, refresh, refreshing, candles, history } = useLiveMarket(symbol, period);
  const { name, ticker, base, price, decimals } = selected;
  const interval = PERIODS[period].interval.replace('m', ' min').replace('h', ' h');
  const select = (value: string) => {
    setSymbol(value);
    if (window.innerWidth < 1024) panel.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <>
      <PublicHeader />
      <main className={`mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 ${user ? 'pb-28' : 'pb-10'}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-4 sm:py-6">
          <h1 className="font-display text-[23px] font-bold tracking-tight sm:text-[32px]">Marché crypto</h1>
          <div className="flex items-center gap-2 text-xs sm:gap-4 sm:text-sm">
            <span className="inline-flex items-center gap-2 font-medium" role="status">
              <span className={`h-2 w-2 rounded-full ${connection === 'live' ? 'bg-success' : connection === 'connecting' ? 'bg-muted-foreground' : 'bg-warning'}`} />
              {labels[connection]}
            </span>
            <span className="num hidden border-l border-foreground/20 pl-4 text-muted-foreground sm:block">
              Binance Spot {ticker && ' · ' + new Date(ticker.time).toLocaleTimeString('fr-FR')}
            </span>
            <button type="button" aria-label="Actualiser les cours" title="Actualiser les cours" disabled={refreshing} onClick={() => void refresh()}
              className="grid h-9 w-9 place-items-center rounded-sm border border-border bg-card hover:text-primary disabled:opacity-60">
              <RefreshCw className={refreshing ? 'animate-spin' : ''} size={16} />
            </button>
          </div>
        </div>
        {connection === 'stale' && <p role="alert" className="mb-4 flex items-center gap-2 border-l-2 border-warning bg-card px-4 py-3 text-sm">
          <WifiOff size={17} />{price ? 'Derniers cours connus. Les prix peuvent avoir changé.' : 'Cours indisponibles.'} Reconnexion automatique en cours.
        </p>}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_382px] xl:gap-5">
          <section ref={panel} className="surface min-w-0 scroll-mt-2 overflow-hidden" aria-label={`Cours de ${name}`}>
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-4 p-4 sm:px-6 sm:py-5">
              <div>
                <div className="flex items-center gap-3">
                  <div className="relative flex items-center gap-1.5 rounded-sm focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
                    <h2 className="font-display text-lg font-bold">{name}</h2>
                    <ChevronDown size={16} />
                    <select aria-label="Choisir une cryptomonnaie" value={symbol} onChange={event => setSymbol(event.target.value)}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
                      {MARKET_PAIRS.map(pair => <option value={pair.symbol} key={pair.symbol}>{pair.name} · {pair.base}</option>)}
                    </select>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">{base}/USDT</span>
                </div>
                <div className="num mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <strong className="text-[28px] font-semibold tracking-tight sm:text-[34px]">{formatPrice(price, decimals)}</strong>
                  <span className={`rounded-sm px-2 py-1 text-xs font-semibold ${changeColor(ticker?.change)} ${!ticker ? 'bg-secondary' : ticker.change < 0 ? 'bg-primary/10' : 'bg-success/10'}`}>
                    {formatChange(ticker?.change)} <span className="text-[10px]">24 h</span>
                  </span>
                </div>
              </div>
              <dl className="num flex w-full justify-between gap-2 text-xs sm:w-auto sm:gap-5">
                {[
                  ['Haut 24 h', formatPrice(ticker?.high, decimals)],
                  ['Bas 24 h', formatPrice(ticker?.low, decimals)],
                  ['Vol. 24 h (USDT)', ticker ? formatVolume(ticker.volume) : '—'],
                ].map(([key,value]) => <div key={key}>
                  <dt className="mb-1.5 text-muted-foreground">{key}</dt><dd className="whitespace-nowrap font-semibold sm:text-sm">{value}</dd>
                </div>)}
              </dl>
            </div>
            <div className="flex items-center justify-between gap-1 border-y border-border px-2 py-2 sm:px-5">
              <div role="group" aria-label="Période du graphique" className="flex gap-0.5 sm:gap-1">
                {(Object.keys(PERIODS) as Period[]).map(item => (
                  <button key={item} type="button" aria-pressed={period === item} onClick={() => setPeriod(item)}
                    className={`h-9 whitespace-nowrap rounded-sm px-1.5 text-xs font-semibold min-[365px]:px-2.5 sm:min-w-14 sm:text-sm ${period === item ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-secondary'}`}>
                    {item}
                  </button>
                ))}
              </div>
              <div role="group" aria-label="Type de graphique" className="flex gap-0.5 border-l border-border pl-1 sm:pl-3">
                {[ChartCandlestick, ChartLine].map((Icon, i) => (
                  <button key={i} type="button" title={i ? 'Courbe' : 'Bougies'} aria-label={i ? 'Courbe' : 'Bougies'} aria-pressed={line === !!i}
                    onClick={() => setLine(!!i)} className={`grid h-9 w-8 place-items-center rounded-sm sm:w-10 ${line === !!i ? 'bg-secondary text-foreground' : 'text-muted-foreground hover:bg-secondary/50'}`}>
                    <Icon size={18} />
                  </button>
                ))}
              </div>
            </div>
            <div className="px-3 py-4 sm:px-5">
              {candles.length > 1 ? (
                <PriceChart key={symbol + period} {...{ candles, period, decimals, base, line }} />
              ) : (
                <div className="flex h-72 flex-col items-center justify-center gap-4 text-sm text-muted-foreground sm:h-[344px]" role="status">
                  {history.isError ? <>Historique indisponible<button type="button" className="btn-ghost" onClick={() => void history.refetch()}>Réessayer</button></> :
                    <><RefreshCw className="animate-spin" size={20} />Chargement du graphique…</>}
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-3.5 text-[11px] text-muted-foreground sm:px-6 sm:text-xs">
              <span>{history.isError ? 'Historique à actualiser' : `Intervalle ${interval} · Heure locale`}</span>
              <span className="num sm:hidden">Binance Spot {ticker && ' · ' + new Date(ticker.time).toLocaleTimeString('fr-FR')}</span>
              <span className="hidden sm:inline">Prix et volume sur 24 h en USDT</span>
            </div>
          </section>
          <MarketList quotes={quotes} current={symbol} onSelect={select} />
        </div>
        <PaperTrading quotes={quotes.filter(q => botSymbols.has(q.symbol))} />
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-border py-4 text-sm font-medium">
          <Link to="/plans" className="inline-flex items-center gap-2 hover:underline">Découvrir les 8 robots de trading en simulation <ArrowRight size={16} /></Link>
          {isHolidaySeason() && <Link to="/redeem" className="inline-flex items-center gap-2 text-accent hover:underline"><Gift size={16} />Échanger un code cadeau</Link>}
        </div>
      </main>
      {user && <BottomNavigation />}
    </>
  );
}
