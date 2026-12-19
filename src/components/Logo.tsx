import oracleMark from '@/assets/oraclys-logo.png';
import { isHolidaySeason } from '@/lib/seasonal';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'icon-only' | 'full';
}

const Logo = ({ className = "", size = 'md', variant = 'full' }: LogoProps) => {
  const holiday = isHolidaySeason();
  const iconSizes = {
    sm: 'w-9 h-9',
    md: 'w-12 h-12',
    lg: 'w-16 h-16',
    xl: 'w-24 h-24',
  };
  const textSizes = {
    sm: 'text-base',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-4xl',
  };

  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <div className={`relative ${iconSizes[size]} flex-shrink-0`}>
        <img src={oracleMark} alt="ORACLYS" width={1024} height={1024} className="w-full h-full object-contain drop-shadow-lg" />
        {holiday && (
          <svg
            aria-hidden="true"
            viewBox="0 0 64 52"
            className="pointer-events-none absolute -top-[22%] -right-[16%] w-[64%] h-auto rotate-[16deg] drop-shadow-sm"
          >
            {/* Main red cap */}
            <path
              d="M9 36 C12 15, 29 5, 48 11 C53 13, 56 17, 56 22 C50 18, 42 19, 39 27 L46 36 Z"
              fill="hsl(var(--primary))"
            />
            {/* Subtle depth fold */}
            <path
              d="M27 11 C36 9, 46 11, 52 16 C45 15, 38 18, 34 25 C31 19, 29 14, 27 11 Z"
              fill="hsl(356 80% 34% / 0.55)"
            />
            {/* White fluffy cuff */}
            <rect
              x="4"
              y="32"
              width="44"
              height="11"
              rx="5.5"
              fill="#ffffff"
              stroke="hsl(var(--foreground) / 0.1)"
              strokeWidth="1.2"
            />
            {/* White pompon */}
            <circle
              cx="56"
              cy="25"
              r="6.2"
              fill="#ffffff"
              stroke="hsl(var(--foreground) / 0.1)"
              strokeWidth="1.2"
            />
          </svg>
        )}
      </div>
      {variant === 'full' && (
        <span className={`font-display font-extrabold text-current tracking-tight ${textSizes[size]}`}>
          ORACLYS
        </span>
      )}
    </div>
  );
};

export default Logo;
