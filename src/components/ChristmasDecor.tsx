import { isHolidaySeason } from '@/lib/seasonal';

const FLAKES = [
  { left: '4%', size: 4, duration: 14, delay: -2, drift: '14px', desktopOnly: false },
  { left: '19%', size: 5, duration: 15, delay: -5, drift: '18px', desktopOnly: false },
  { left: '34%', size: 4, duration: 16, delay: -3, drift: '12px', desktopOnly: false },
  { left: '51%', size: 4, duration: 14, delay: -7, drift: '15px', desktopOnly: false },
  { left: '67%', size: 5, duration: 16, delay: -4, drift: '16px', desktopOnly: false },
  { left: '82%', size: 4, duration: 15, delay: -6, drift: '12px', desktopOnly: false },
];

/** A quiet seasonal accent, limited to December and the first days of January. */
const ChristmasDecor = () => {
  if (!isHolidaySeason()) return null;

  return (
    <>
    <div aria-hidden="true" className="christmas-ribbon fixed inset-x-0 top-0 z-[60] h-[3px] pointer-events-none" />
    <div aria-hidden="true" className="christmas-snow-layer fixed inset-0 z-[55] overflow-hidden pointer-events-none">
      {FLAKES.map((f, idx) => (
        <span
          key={idx}
          className={`christmas-flake ${f.desktopOnly ? 'hidden sm:block' : ''}`}
          style={{
            left: f.left,
            width: `${f.size}px`,
            height: `${f.size}px`,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--flake-drift' as string]: f.drift,
          }}
        />
      ))}
    </div>
  </>
  );
};

export default ChristmasDecor;
