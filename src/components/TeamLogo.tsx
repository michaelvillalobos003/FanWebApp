import { useEffect, useState } from 'react';
import { TEAM_ID_BY_ABBR } from '../services/mlbApi';

interface TeamLogoProps {
  team: string;
  teamId?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  surface?: 'dark' | 'light';
  variant?: 'cap' | 'primary';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<TeamLogoProps['size']>, string> = {
  xs: 'w-4 h-4',
  sm: 'w-5 h-5',
  md: 'w-6 h-6',
  lg: 'w-8 h-8',
};

export default function TeamLogo({
  team,
  teamId,
  size = 'sm',
  surface = 'dark',
  variant = 'cap',
  className = '',
}: TeamLogoProps) {
  const resolvedId = teamId ?? TEAM_ID_BY_ABBR[team.toUpperCase()];
  const [stage, setStage] = useState<'primary' | 'alt' | 'fallback'>('primary');

  useEffect(() => {
    setStage('primary');
  }, [resolvedId, variant, surface]);

  if (!resolvedId || stage === 'fallback') {
    return (
      <span
        aria-hidden="true"
        className={`${SIZE_CLASSES[size]} inline-flex items-center justify-center rounded-full text-[9px] font-semibold tracking-tight shrink-0 ${
          surface === 'light'
            ? 'bg-[#e6e6e8] text-[#1d1d1f]'
            : 'bg-[#333336] text-[#f5f5f7]'
        } ${className}`}
      >
        {team.slice(0, 3)}
      </span>
    );
  }

  const primarySrc =
    variant === 'primary'
      ? `https://www.mlbstatic.com/team-logos/${resolvedId}.svg`
      : surface === 'light'
      ? `https://www.mlbstatic.com/team-logos/team-cap-on-light/${resolvedId}.svg`
      : `https://www.mlbstatic.com/team-logos/team-cap-on-dark/${resolvedId}.svg`;

  const altSrc = `https://www.mlbstatic.com/team-logos/${resolvedId}.svg`;
  const src = stage === 'primary' ? primarySrc : altSrc;

  return (
    <img
      src={src}
      alt={`${team} logo`}
      referrerPolicy="no-referrer"
      onError={() => {
        if (stage === 'primary' && primarySrc !== altSrc) {
          setStage('alt');
        } else {
          setStage('fallback');
        }
      }}
      className={`${SIZE_CLASSES[size]} object-contain shrink-0 select-none ${className}`}
    />
  );
}
