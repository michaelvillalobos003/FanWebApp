import { CSSProperties, ReactNode } from 'react';

interface SpotlightCardProps {
  children: ReactNode;
  className?: string;
  onClick?: () => void;
  interactive?: boolean;
  surface?: 'charcoal' | 'black' | 'light';
  style?: CSSProperties;
}

export default function SpotlightCard({
  children,
  className = '',
  onClick,
  interactive = false,
  surface = 'charcoal',
  style,
}: SpotlightCardProps) {
  const surfaceClass =
    surface === 'light'
      ? 'bg-[#ffffff] border border-[#86868b]/20 text-[#1d1d1f]'
      : surface === 'black'
      ? 'bg-[#000000] border border-[#86868b]/30 text-[#f5f5f7]'
      : 'bg-[#1d1d1f] border border-[#86868b]/25 text-[#f5f5f7]';

  const hoverClass =
    surface === 'light'
      ? 'hover:border-[#86868b]/60'
      : 'hover:border-[#86868b]/60 hover:bg-[#242426]';

  return (
    <div
      onClick={onClick}
      style={style}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      onKeyDown={
        interactive && onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`group relative overflow-hidden rounded-[28px] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${surfaceClass} ${
        interactive
          ? `cursor-pointer ${hoverClass} hover:-translate-y-1 active:scale-[0.985]`
          : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}
