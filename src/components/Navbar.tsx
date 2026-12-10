import { useState } from 'react';
import { Menu, Sparkles, X } from 'lucide-react';
import { AppView, ScoutUser } from '../types/statcast';
import BrandLogo from './BrandLogo';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  user: ScoutUser | null;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  chatOpen: boolean;
  onToggleChat: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'clubhouse', label: 'Clubhouse' },
  { id: 'players', label: 'Players' },
  { id: 'matchup', label: 'Matchup' },
  { id: 'watchlist', label: 'Watchlist' },
];

export default function Navbar({
  activeView,
  onNavigate,
  user,
  onOpenAuth,
  chatOpen,
  onToggleChat,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#000000]/90 backdrop-blur-md border-b border-[#86868b]/25">
      <div className="max-w-[1440px] mx-auto px-5 sm:px-10 h-12 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('clubhouse')}
          className="inline-flex items-center gap-2.5 text-[19px] font-normal tracking-[-0.015em] text-[#f5f5f7] whitespace-nowrap shrink-0 cursor-pointer hover:text-[#ffffff] transition-colors duration-200"
        >
          <BrandLogo size={22} />
          <span>Baseball</span>
        </button>

        {/* Zone 2: Nav Links + Chat AI next to Watchlist */}
        <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeView === item.id || (activeView === 'profile' && item.id === 'players');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-1 text-[12px] font-normal tracking-[-0.01em] whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 ${
                  isActive
                    ? 'text-[#ffffff]'
                    : 'text-[#cccccc]/80 hover:text-[#ffffff]'
                }`}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className={`absolute left-0 right-0 -bottom-[11px] h-[1.5px] bg-[#2997ff] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isActive ? 'scale-x-100' : 'scale-x-0'
                  }`}
                />
              </button>
            );
          })}

          <button
            type="button"
            onClick={onToggleChat}
            aria-pressed={chatOpen}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-normal tracking-[-0.01em] whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 border ${
              chatOpen
                ? 'bg-[#0071e3]/20 text-[#2997ff] border-[#2997ff]/50'
                : 'bg-[#1d1d1f] text-[#f5f5f7] border-[#86868b]/35 hover:border-[#2997ff]/50 hover:text-[#ffffff]'
            }`}
          >
            <Sparkles size={12} className="text-[#2997ff]" />
            <span>Chat AI</span>
          </button>
        </nav>

        {/* Zone 3: Auth Actions */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onToggleChat}
            aria-pressed={chatOpen}
            className={`md:hidden inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] whitespace-nowrap shrink-0 cursor-pointer transition-all border ${
              chatOpen
                ? 'bg-[#0071e3]/20 text-[#2997ff] border-[#2997ff]/50'
                : 'bg-[#1d1d1f] text-[#f5f5f7] border-[#86868b]/35'
            }`}
          >
            <Sparkles size={12} className="text-[#2997ff]" />
            <span>Chat AI</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-full px-4 py-1 text-[12px] font-normal whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 bg-[#333336] text-[#f5f5f7] hover:bg-[#424245]"
            >
              {user.name}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="rounded-full px-3 py-1 text-[12px] font-normal whitespace-nowrap shrink-0 cursor-pointer transition-colors duration-200 text-[#cccccc]/80 hover:text-[#ffffff]"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="rounded-full px-4 py-1 text-[12px] font-normal whitespace-nowrap shrink-0 cursor-pointer transition-all duration-200 bg-[#0071e3] text-[#ffffff] hover:brightness-110 active:scale-[0.97]"
              >
                Sign Up
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            className="md:hidden p-1.5 rounded-[10px] text-[#f5f5f7] hover:bg-[#1d1d1f] cursor-pointer transition-colors"
          >
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden bg-[#1d1d1f] border-b border-[#86868b]/30 px-5 py-3 flex flex-col gap-1 animate-theater-view">
          {NAV_ITEMS.map((item) => {
            const isActive =
              activeView === item.id || (activeView === 'profile' && item.id === 'players');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`text-left py-2.5 px-3.5 rounded-[10px] text-[14px] cursor-pointer transition-colors ${
                  isActive
                    ? 'bg-[#333336] text-[#2997ff]'
                    : 'text-[#cccccc]/80 hover:text-[#ffffff]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => {
              onToggleChat();
              setMobileMenuOpen(false);
            }}
            className={`flex items-center gap-2 text-left py-2.5 px-3.5 rounded-[10px] text-[14px] cursor-pointer transition-colors ${
              chatOpen
                ? 'bg-[#333336] text-[#2997ff]'
                : 'text-[#f5f5f7] hover:text-[#ffffff]'
            }`}
          >
            <Sparkles size={14} className="text-[#2997ff]" />
            <span>Chat AI</span>
          </button>
        </div>
      )}
    </header>
  );
}
