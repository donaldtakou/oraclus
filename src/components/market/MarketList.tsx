import { memo, useState } from 'react';
import { ArrowDownUp, Search, X } from 'lucide-react';
import { changeColor, formatChange, formatPrice, type LiveQuote, type MarketCandle } from '@/lib/market';

const Trend = memo(function Trend({ candles }: { candles: MarketCandle[] }) {
  if (candles.length < 2) return <span />;
  const values = candles.map(c => c.close);
  const low = Math.min(...values);
  const span = Math.max(Math.max(...values) - low, Number.EPSILON);
  const points = values.map((v, i) => (i * 66 / (values.length - 1)) + ',' + (28 - 26 * (v - low) / span)).join(' ');
  return (
    <svg aria-hidden viewBox="0 0 66 30" className={`w-full ${changeColor(values.at(-1)! - values[0])}`}>
      <polyline points={points} fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" />
    </svg>
  );
});

const row = 'grid grid-cols-[minmax(60px,1fr)_minmax(38px,0.85fr)_1.25fr_1fr] items-center gap-2 px-3 sm:px-4';
export default function MarketList({ quotes, current, onSelect }: {
  quotes: LiveQuote[]; current: string; onSelect: (symbol: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState(0);
  const [searching, setSearching] = useState(false);
  const filtered = quotes.filter(q => (q.base + ' ' + q.name).toLowerCase().includes(search.trim().toLowerCase()));
  if (sort) filtered.sort((a, b) => sort * ((a.ticker?.change ?? 0) - (b.ticker?.change ?? 0)));
  const closeSearch = () => { setSearch(''); setSearching(false); };

  return (
    <aside className="surface min-w-0 overflow-hidden" aria-label="Liste des cryptomonnaies">
      <div className="flex h-14 items-center justify-between gap-2 border-b border-border px-4">
        {searching ? (
          <>
            <input autoFocus type="search" className="min-w-0 flex-1 bg-transparent text-sm outline-none" aria-label="Rechercher un actif"
              placeholder="Nom ou symbole" value={search} onChange={e => setSearch(e.target.value)}
              onKeyDown={e => { if (e.key === 'Escape') closeSearch(); }} />
            <button type="button" onClick={closeSearch} className="grid h-11 w-10 place-items-center" aria-label="Fermer la recherche"><X size={18} /></button>
          </>
        ) : (
          <>
            <h2 className="text-base font-semibold">Cryptomonnaies</h2>
            <button type="button" className="-mr-2 grid h-11 w-10 place-items-center text-muted-foreground hover:text-primary" onClick={() => setSearching(true)} aria-label="Rechercher un actif"><Search size={18} /></button>
          </>
        )}
      </div>
      <div className={`${row} h-10 text-right text-[11px] font-medium text-muted-foreground`}>
        <span className="text-left">Actif</span><span className="text-center">2 h</span><span>Prix (USDT)</span>
        <button onClick={() => setSort(sort === -1 ? 1 : sort === 1 ? 0 : -1)} type="button" aria-label="Trier par variation sur 24 heures"
          className="flex h-10 items-center justify-end gap-1 hover:text-foreground">{sort ? (sort === 1 ? '↑' : '↓') : <ArrowDownUp size={12} />} 24 h</button>
      </div>
      {filtered.map(quote => (
        <button key={quote.symbol} type="button" aria-pressed={quote.symbol === current} onClick={() => onSelect(quote.symbol)}
          className={`${row} num relative min-h-[60px] w-full border-t border-border text-right text-xs transition-colors lg:min-h-[63px] xl:text-[13px] ${quote.symbol === current ? 'bg-secondary/65 before:absolute before:inset-y-0 before:w-[3px] before:bg-primary' : 'hover:bg-secondary/40'}`}>
          <span className="min-w-0 text-left">
            <strong className="block text-sm">{quote.base}</strong>
            <span className="block truncate text-[11px] text-muted-foreground">{quote.name}</span>
          </span>
          <Trend candles={quote.candles} />
          <span className="whitespace-nowrap font-medium">{formatPrice(quote.price, quote.decimals)}</span>
          <span className={`whitespace-nowrap font-semibold ${changeColor(quote.ticker?.change)}`}>{formatChange(quote.ticker?.change)}</span>
        </button>
      ))}
      {!filtered.length && <p className="p-5 text-sm text-muted-foreground">Aucun actif trouvé.</p>}
    </aside>
  );
}
