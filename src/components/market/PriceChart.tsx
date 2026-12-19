import { memo, useEffect, useRef, useState, type PointerEvent } from 'react';
import { formatPrice, formatVolume, type MarketCandle, type Period } from '@/lib/market';

type Props = {
  candles: MarketCandle[];
  period: Period;
  decimals: number;
  base: string;
  line: boolean;
};

const stamp = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit' });
const time = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit' });
const gain = 'hsl(var(--success))';
const loss = 'hsl(var(--primary))';
const tone = (candle: MarketCandle) => candle.close >= candle.open ? gain : loss;

function PriceChart({ candles, period, decimals, base, line }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(700);
  const [cursor, setCursor] = useState<number | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(entries => setWidth(Math.floor(entries[0].contentRect.width)));
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);

  const mobile = width < 520;
  const height = mobile ? 288 : 344;
  const right = width - (mobile ? 68 : 80);
  const bottom = height - 84;
  const low = Math.min(...candles.map(c => line ? c.close : c.low));
  const high = Math.max(...candles.map(c => line ? c.close : c.high));
  const span = Math.max(high - low, 4 * 10 ** -decimals);
  const topPrice = (high + low) / 2 + span * 0.57;
  const plotSpan = 1.14 * span;
  const volumeMax = Math.max(...candles.map(c => c.volume), 1);
  const y = (price: number) => 12 + (topPrice - price) / plotSpan * (bottom - 12);
  const step = right / candles.length;
  const x = (i: number) => (i + 0.5) * step;
  const bodyWidth = Math.max(1, step * 0.72);
  const last = candles[candles.length - 1];
  const selected = cursor === null ? null : candles[cursor];
  const color = line ? (last.close >= candles[0].close ? gain : loss) : tone(last);
  const price = (value: number) => formatPrice(value, decimals);
  const axis = period.endsWith('j') ? day : time;
  const ticks = mobile ? 3 : 6;
  function inspect(event: PointerEvent<SVGSVGElement>) {
    const px = event.clientX - event.currentTarget.getBoundingClientRect().left;
    setCursor(px >= 0 && px < right ? Math.floor(px / step) : null);
  }

  return (
    <div ref={container} className="relative">
      <svg width="100%" height={height} role="img" tabIndex={0}
        aria-label={`${line ? 'Courbe' : 'Bougies'} et volumes de ${base} sur ${period}. Utilisez les flèches pour parcourir les cours.`}
        className="num block touch-pan-y text-[10px] text-muted-foreground outline-offset-2 sm:text-[11px]"
        onPointerMove={inspect}
        onPointerDown={inspect}
        onPointerLeave={e => { if (e.pointerType !== 'touch') setCursor(null); }}
        onBlur={() => setCursor(null)}
        onKeyDown={e => {
          if (e.key === 'Escape') setCursor(null);
          if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
          e.preventDefault();
          const index = (cursor ?? candles.length - 1) + (e.key === 'ArrowLeft' ? -1 : 1);
          setCursor(Math.max(0, Math.min(candles.length - 1, index)));
        }}>
        {Array.from({ length: 5 }, (_, i) => {
          const tick = topPrice - i * plotSpan / 4;
          return <g key={i}>
            <line x2={right} y1={y(tick)} y2={y(tick)} stroke="hsl(var(--border))" strokeDasharray="3 4" />
            {Math.abs(y(last.close) - y(tick)) > 17 &&
              <text x={width - 4} y={y(tick) + 4} textAnchor="end" fill="currentColor">{price(tick)}</text>}
          </g>;
        })}
        {Array.from({ length: ticks }, (_, i) => {
          const index = Math.round(i * (candles.length - 1) / (ticks - 1));
          return <g key={i}>
            <line x1={x(index)} x2={x(index)} y1={12} y2={height - 26} stroke="hsl(var(--border) / 0.55)" />
            <text x={x(index)} y={height - 5} textAnchor={!i ? 'start' : i === ticks - 1 ? 'end' : 'middle'} fill="currentColor">
              {axis.format(candles[index].openTime)}
            </text>
          </g>;
        })}
        {candles.map((c, i) => {
          const volume = 42 * c.volume / volumeMax;
          return <g key={c.openTime} fill={tone(c)}>
            {!line && <>
              <line x1={x(i)} x2={x(i)} y1={y(c.high)} y2={y(c.low)} stroke={tone(c)} />
              <rect x={x(i) - bodyWidth / 2} width={bodyWidth} y={y(Math.max(c.open, c.close))} height={Math.max(1, Math.abs(y(c.open) - y(c.close)))} />
            </>}
            <rect x={x(i) - bodyWidth / 2} width={bodyWidth} y={height - 26 - volume} height={volume} opacity=".45" />
          </g>;
        })}
        {line && <polyline points={candles.map((c, i) => x(i) + ',' + y(c.close)).join(' ')} fill="none" stroke={color} strokeLinejoin="round" strokeWidth={2} />}
        <text x={width - 4} y={height - 38} textAnchor="end" fill="currentColor">Vol. {base}</text>
        <line x2={right} y1={y(last.close)} y2={y(last.close)} stroke={color} strokeDasharray="4 3" />
        <rect x={right} y={y(last.close) - 11} width={width - right} height={22} rx={3} fill={color} />
        <text x={(right + width) / 2} y={y(last.close) + 4} textAnchor="middle" fill="hsl(var(--primary-foreground))" fontWeight={600}>{price(last.close)}</text>
        {selected && <>
          <line x1={x(cursor!)} x2={x(cursor!)} y1={8} y2={height - 22} stroke="currentColor" strokeDasharray="3 3" />
          <circle cx={x(cursor!)} cy={y(selected.close)} r={4} fill="hsl(var(--foreground))" stroke="hsl(var(--card))" strokeWidth={1.5} />
        </>}
      </svg>
      {selected && (
        <div role="status" className={`num pointer-events-none absolute top-3 min-w-[148px] rounded-sm bg-foreground px-3 py-2 text-xs text-background ${x(cursor!) < right / 2 ? 'right-1' : 'left-1'}`}>
          <p className="mb-1.5 font-semibold">{stamp.format(selected.openTime)}</p>
          {[['Ouverture', price(selected.open)], ['Haut', price(selected.high)], ['Bas', price(selected.low)],
            [selected.isClosed ? 'Clôture' : 'Dernier', price(selected.close)], ['Volume', formatVolume(selected.volume) + ' ' + base]].map(([key, value]) =>
            <p key={key} className="flex justify-between gap-3 leading-5"><span className="opacity-75">{key}</span>{value}</p>)}
        </div>
      )}
    </div>
  );
}

export default memo(PriceChart);
