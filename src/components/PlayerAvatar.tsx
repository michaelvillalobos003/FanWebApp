import { useEffect, useState } from 'react';
import TeamLogo from './TeamLogo';

interface PlayerAvatarProps {
  mlbId: number;
  name: string;
  headshotUrl?: string;
  team?: string;
  teamId?: number;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'xxl' | 'portrait';
  surface?: 'dark' | 'light';
}

const SIZE_CLASSES: Record<NonNullable<PlayerAvatarProps['size']>, string> = {
  sm: 'w-10 h-10 text-[12px] rounded-full',
  md: 'w-12 h-12 text-[14px] rounded-full',
  lg: 'w-16 h-16 text-[18px] rounded-full',
  xl: 'w-20 h-20 text-[22px] rounded-full',
  xxl: 'w-28 h-28 sm:w-32 sm:h-32 text-[28px] rounded-full',
  portrait: 'w-40 h-40 sm:w-48 sm:h-48 text-[34px] rounded-[28px]',
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase();
}

export default function PlayerAvatar({
  mlbId,
  name,
  headshotUrl,
  team,
  teamId,
  size = 'md',
  surface = 'dark',
}: PlayerAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [mlbId, headshotUrl]);

  const frameColors =
    surface === 'light'
      ? 'bg-gradient-to-b from-[#ffffff] to-[#e6e6eb] border border-[#86868b]/30 text-[#1d1d1f]'
      : 'bg-gradient-to-b from-[#2f2f35] to-[#161619] border border-[#86868b]/35 text-[#f5f5f7]';

  if (!headshotUrl || failed) {
    return (
      <div
        aria-label={name}
        className={`${SIZE_CLASSES[size]} ${frameColors} relative font-semibold flex flex-col items-center justify-center gap-1 shrink-0 select-none overflow-hidden`}
      >
        {team ? (
          <>
            <TeamLogo
              team={team}
              teamId={teamId}
              size={size === 'portrait' || size === 'xxl' ? 'lg' : size === 'xl' ? 'md' : 'sm'}
              surface={surface}
            />
            {(size === 'portrait' || size === 'xxl' || size === 'xl') && (
              <span className="text-[11px] font-semibold opacity-75">{getInitials(name)}</span>
            )}
          </>
        ) : (
          <span>{getInitials(name)}</span>
        )}
      </div>
    );
  }

  const eager = size === 'portrait' || size === 'xxl' || size === 'xl';

  return (
    <div className={`${SIZE_CLASSES[size]} ${frameColors} overflow-hidden shrink-0`}>
      <img
        src={headshotUrl}
        alt={`${name} headshot`}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover object-top scale-[1.06] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.12]"
      />
    </div>
  );
}
