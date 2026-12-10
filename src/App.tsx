import { useCallback, useEffect, useRef, useState } from 'react';
import { PLAYERS as CURATED_PLAYERS } from './data/players';
import { fetchAllMlbPlayers, MLB_SEASON } from './services/mlbApi';
import { AppView, Player, ScoutUser, ScoutingNote } from './types/statcast';
import {
  createNote,
  deleteNote,
  getFavorites,
  getNotes,
  getSessionUser,
  getWorkspaceState,
  loadRemoteWorkspaceState,
  removeFavorite,
  resendVerificationEmail,
  saveRemoteWorkspaceState,
  saveWorkspaceState,
  signInDemoScout,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  subscribeToAuthChanges,
  toggleFavorite,
  updateNote,
} from './services/dataService';
import Navbar from './components/Navbar';
import BrandLogo from './components/BrandLogo';
import AuthModal from './components/AuthModal';
import Toast, { ToastVariant } from './components/Toast';
import ClubhouseView from './components/ClubhouseView';
import PlayersView from './components/PlayersView';
import ProfileView from './components/ProfileView';
import MatchupView from './components/MatchupView';
import WatchlistView from './components/WatchlistView';
import ChatAiDrawer from './components/ChatAiDrawer';

interface ToastState {
  message: string;
  variant: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
}

export type RosterStatus = 'loading' | 'live' | 'cache' | 'fallback';

export default function App() {
  const initialWorkspace = useRef(getWorkspaceState());

  const [players, setPlayers] = useState<Player[]>(() =>
    CURATED_PLAYERS.map((p) => ({ ...p, isFeatured: true }))
  );
  const [rosterStatus, setRosterStatus] = useState<RosterStatus>('loading');
  const [rosterSeason, setRosterSeason] = useState<number>(MLB_SEASON);

  const [activeView, setActiveView] = useState<AppView>(initialWorkspace.current.activeView);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(
    initialWorkspace.current.selectedPlayerId
  );
  const [matchupPlayerAId, setMatchupPlayerAId] = useState<string>(
    initialWorkspace.current.matchupPlayerAId
  );
  const [matchupPlayerBId, setMatchupPlayerBId] = useState<string>(
    initialWorkspace.current.matchupPlayerBId
  );
  const [playersTeamFilter, setPlayersTeamFilter] = useState<string>('ALL');

  const [user, setUser] = useState<ScoutUser | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [notes, setNotes] = useState<ScoutingNote[]>([]);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'signup'>('login');
  const [chatOpen, setChatOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const workspaceSyncTimerRef = useRef<number | null>(null);

  const openAuthModal = useCallback((mode: 'login' | 'signup' = 'login') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const showToast = useCallback(
    (
      message: string,
      variant: ToastVariant = 'info',
      actionLabel?: string,
      onAction?: () => void
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({ message, variant, actionLabel, onAction });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3800);
    },
    []
  );

  useEffect(() => {
    const localState = {
      activeView,
      selectedPlayerId,
      matchupPlayerAId,
      matchupPlayerBId,
    };
    saveWorkspaceState(localState);

    if (user && !user.isDemo && user.emailVerified) {
      if (workspaceSyncTimerRef.current) {
        window.clearTimeout(workspaceSyncTimerRef.current);
      }
      workspaceSyncTimerRef.current = window.setTimeout(() => {
        const fullState = getWorkspaceState();
        void saveRemoteWorkspaceState(user.id, fullState).catch(() => {});
      }, 1500);
    }

    return () => {
      if (workspaceSyncTimerRef.current) {
        window.clearTimeout(workspaceSyncTimerRef.current);
      }
    };
  }, [activeView, selectedPlayerId, matchupPlayerAId, matchupPlayerBId, user]);

  const loadRoster = useCallback(async (forceRefresh = false) => {
    setRosterStatus('loading');
    const result = await fetchAllMlbPlayers(forceRefresh);
    setPlayers(result.players);
    setRosterSeason(result.season);
    setRosterStatus(result.source);
  }, []);

  useEffect(() => {
    let active = true;
    fetchAllMlbPlayers(false).then((result) => {
      if (!active) return;
      setPlayers(result.players);
      setRosterSeason(result.season);
      setRosterStatus(result.source);
    });
    return () => {
      active = false;
    };
  }, []);

  const loadUserWorkspace = useCallback(
    async (activeUser: ScoutUser | null) => {
      if (!activeUser) {
        setFavorites([]);
        setNotes([]);
        return;
      }
      try {
        const [favs, userNotes, remoteWorkspace] = await Promise.all([
          getFavorites(activeUser.id),
          getNotes(activeUser.id),
          loadRemoteWorkspaceState(activeUser.id).catch(() => null),
        ]);
        setFavorites(favs);
        setNotes(userNotes);
        if (remoteWorkspace) {
          setSelectedPlayerId(remoteWorkspace.selectedPlayerId);
          setMatchupPlayerAId(remoteWorkspace.matchupPlayerAId);
          setMatchupPlayerBId(remoteWorkspace.matchupPlayerBId);
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to load watchlist data.',
          'error'
        );
      }
    },
    [showToast]
  );

  useEffect(() => {
    let mounted = true;
    getSessionUser()
      .then((sessionUser) => {
        if (!mounted) return;
        setUser(sessionUser);
        void loadUserWorkspace(sessionUser);
      })
      .catch(() => {
        // Session check failed gracefully
      });

    const unsubscribe = subscribeToAuthChanges((nextUser) => {
      if (!mounted) return;
      setUser(nextUser);
      void loadUserWorkspace(nextUser);
    });

    return () => {
      mounted = false;
      unsubscribe();
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, [loadUserWorkspace]);

  const navigateTo = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPlayerProfile = (playerId: string) => {
    setSelectedPlayerId(playerId);
    navigateTo('profile');
  };

  const handleExploreTeam = (teamAbbr: string) => {
    setPlayersTeamFilter(teamAbbr || 'ALL');
    navigateTo('players');
  };

  const handleExploreAllPlayers = () => {
    setPlayersTeamFilter('ALL');
    navigateTo('players');
  };

  const handleComparePlayer = (playerId: string) => {
    setMatchupPlayerAId(playerId);
    if (matchupPlayerBId === playerId) {
      const fallback = players.find((p) => p.id !== playerId);
      if (fallback) setMatchupPlayerBId(fallback.id);
    }
    navigateTo('matchup');
  };

  const requireAuth = (): boolean => {
    if (user) return true;
    showToast('Log in or sign up to save players and scouting notes.', 'info', 'Log In', () =>
      openAuthModal('login')
    );
    return false;
  };

  const handleToggleFavorite = async (playerId: string) => {
    if (!requireAuth() || !user) return;
    const player = players.find((p) => p.id === playerId);
    try {
      const result = await toggleFavorite(user.id, playerId);
      setFavorites(result.favorites);
      showToast(
        result.added
          ? `Saved ${player?.name ?? 'player'} to Watchlist.`
          : `Removed ${player?.name ?? 'player'} from Watchlist.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not update Watchlist.',
        'error'
      );
    }
  };

  const handleRemoveFavorite = async (playerId: string) => {
    if (!user) return;
    const player = players.find((p) => p.id === playerId);
    try {
      const updated = await removeFavorite(user.id, playerId);
      setFavorites(updated);
      showToast(`Removed ${player?.name ?? 'player'} from Watchlist.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not remove player from Watchlist.',
        'error'
      );
    }
  };

  const handleCreateNote = async (playerId: string, content: string) => {
    if (!requireAuth() || !user) return;
    try {
      const updated = await createNote(user.id, playerId, content);
      setNotes(updated);
      showToast('Scouting note saved to cloud.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to save scouting note.',
        'error'
      );
      throw err;
    }
  };

  const handleUpdateNote = async (noteId: string, content: string) => {
    if (!requireAuth() || !user) return;
    try {
      const updated = await updateNote(user.id, noteId, content);
      setNotes(updated);
      showToast('Scouting note updated.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to update scouting note.',
        'error'
      );
      throw err;
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    if (!requireAuth() || !user) return;
    try {
      const updated = await deleteNote(user.id, noteId);
      setNotes(updated);
      showToast('Scouting note deleted.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Failed to delete scouting note.',
        'error'
      );
    }
  };

  const handleGoogleSignIn = async () => {
    const signedIn = await signInWithGoogle();
    setUser(signedIn);
    await loadUserWorkspace(signedIn);
    setAuthModalOpen(false);
    showToast(`Logged in with Google as ${signedIn.name}.`, 'success');
  };

  const handleDemoSignIn = async () => {
    const demoUser = await signInDemoScout();
    setUser(demoUser);
    await loadUserWorkspace(demoUser);
    setAuthModalOpen(false);
    showToast('Logged in as Demo Scout.', 'success');
  };

  const handleSignIn = async (email: string, password: string) => {
    const signedIn = await signInWithEmail(email, password);
    setUser(signedIn);
    await loadUserWorkspace(signedIn);
    setAuthModalOpen(false);
    showToast(`Welcome back, ${signedIn.name}.`, 'success');
  };

  const handleSignUp = async (name: string, email: string, password: string) => {
    const created = await signUpWithEmail(name, email, password);
    setUser(created);
    await loadUserWorkspace(created);
    if (created.emailVerified) {
      setAuthModalOpen(false);
      showToast(`Account created for ${created.name}.`, 'success');
    } else {
      showToast('Account created. Check your inbox to verify your email.', 'info');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setUser(null);
      setFavorites([]);
      setNotes([]);
      setAuthModalOpen(false);
      showToast('Logged out.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to log out.', 'error');
    }
  };

  const selectedPlayer = players.find((p) => p.id === selectedPlayerId) ?? players[0];
  const matchupPlayerA = players.find((p) => p.id === matchupPlayerAId) ?? players[0];
  const matchupPlayerB = players.find((p) => p.id === matchupPlayerBId) ?? players[1];

  return (
    <div className="min-h-screen flex flex-col bg-[#000000] text-[#f5f5f7]">
      <Navbar
        activeView={activeView}
        onNavigate={navigateTo}
        user={user}
        onOpenAuth={openAuthModal}
        chatOpen={chatOpen}
        onToggleChat={() => setChatOpen((prev) => !prev)}
      />

      <main className="flex-1">
        {activeView === 'clubhouse' && (
          <ClubhouseView
            players={players}
            rosterStatus={rosterStatus}
            rosterSeason={rosterSeason}
            onExplorePlayers={handleExploreAllPlayers}
            onExploreTeam={handleExploreTeam}
            onOpenMatchup={() => navigateTo('matchup')}
            onSelectPlayer={openPlayerProfile}
          />
        )}

        {activeView === 'players' && (
          <PlayersView
            players={players}
            favorites={favorites}
            rosterStatus={rosterStatus}
            rosterSeason={rosterSeason}
            selectedTeamFilter={playersTeamFilter}
            onChangeTeamFilter={setPlayersTeamFilter}
            onRefreshRoster={() => loadRoster(true)}
            onToggleFavorite={handleToggleFavorite}
            onSelectPlayer={openPlayerProfile}
          />
        )}

        {activeView === 'profile' && (
          <ProfileView
            player={selectedPlayer}
            isFavorite={favorites.includes(selectedPlayer.id)}
            user={user}
            notes={notes}
            onBack={() => navigateTo('players')}
            onToggleFavorite={handleToggleFavorite}
            onCompare={handleComparePlayer}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onOpenAuth={() => openAuthModal('login')}
          />
        )}

        {activeView === 'matchup' && (
          <MatchupView
            players={players}
            playerAId={matchupPlayerAId}
            playerBId={matchupPlayerBId}
            onChangePlayerA={setMatchupPlayerAId}
            onChangePlayerB={setMatchupPlayerBId}
            onSelectPlayer={openPlayerProfile}
          />
        )}

        {activeView === 'watchlist' && (
          <WatchlistView
            players={players}
            favorites={favorites}
            notes={notes}
            user={user}
            onSelectPlayer={openPlayerProfile}
            onRemoveFavorite={handleRemoveFavorite}
            onCreateNote={handleCreateNote}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onExplorePlayers={() => navigateTo('players')}
            onOpenAuth={() => openAuthModal('login')}
          />
        )}
      </main>

      <footer className="bg-[#000000] border-t border-[#86868b]/25 py-10 px-5 sm:px-10">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-[12px] text-[#86868b]">
          <span className="inline-flex items-center gap-2">
            <BrandLogo size={18} />
            <span>
              <span className="text-[#f5f5f7]">Baseball</span> · MLB Analytics &amp; Scouting
            </span>
          </span>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => navigateTo('clubhouse')}
              className="hover:text-[#f5f5f7] cursor-pointer transition-colors"
            >
              Clubhouse
            </button>
            <button
              type="button"
              onClick={() => navigateTo('players')}
              className="hover:text-[#f5f5f7] cursor-pointer transition-colors"
            >
              Players
            </button>
            <button
              type="button"
              onClick={() => navigateTo('matchup')}
              className="hover:text-[#f5f5f7] cursor-pointer transition-colors"
            >
              Matchup
            </button>
            <button
              type="button"
              onClick={() => navigateTo('watchlist')}
              className="hover:text-[#f5f5f7] cursor-pointer transition-colors"
            >
              Watchlist
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        user={user}
        savedCount={{ favorites: favorites.length, notes: notes.length }}
        onClose={() => setAuthModalOpen(false)}
        onGoogleSignIn={handleGoogleSignIn}
        onDemoSignIn={handleDemoSignIn}
        onSignIn={handleSignIn}
        onSignUp={handleSignUp}
        onResendVerification={resendVerificationEmail}
        onSignOut={handleSignOut}
      />

      <ChatAiDrawer
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        players={players}
        rosterSeason={rosterSeason}
        activeView={activeView}
        selectedPlayer={selectedPlayer}
        matchupPlayerA={matchupPlayerA}
        matchupPlayerB={matchupPlayerB}
      />

      <Toast
        message={toast?.message ?? null}
        variant={toast?.variant}
        actionLabel={toast?.actionLabel}
        onAction={toast?.onAction}
        onDismiss={() => setToast(null)}
      />
    </div>
  );
}
