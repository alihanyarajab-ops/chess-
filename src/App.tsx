import { useEffect, useState } from 'react';
import { Globe, Minimize2, Moon, Sun } from 'lucide-react';
import {
  BotProfile,
  NavTab,
  SavedGame,
  TimeControl,
  UserProfile,
} from './types/chess';
import { BOTS, TIME_CONTROLS, getBotById } from './data/bots';
import { localChessStorage } from './utils/storage';
import { extractPgnFromUrl } from './utils/export';
import { setSoundEnabled, setSoundPack } from './utils/sound';
import { stockfishService } from './engine/stockfishService';
import { FirebaseProvider, useAuth } from './firebase/authContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SidebarNav } from './components/SidebarNav';
import { DashboardView } from './components/DashboardView';
import { OnlineView } from './components/OnlineView';
import { PlayView } from './components/PlayView';
import { LocalTwoPlayerView } from './components/LocalTwoPlayerView';
import { ReviewView } from './components/ReviewView';
import { PuzzlesView } from './components/PuzzlesView';
import { LearnView } from './components/LearnView';
import { OpeningsView } from './components/OpeningsView';
import { SkillsLabView } from './components/SkillsLabView';
import { BotsView } from './components/BotsView';
import { ProfileView } from './components/ProfileView';
import { TournamentsView } from './components/TournamentsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AuthModal } from './components/AuthModal';
import { IntroSplash } from './components/IntroSplash';
import { LegendsHubView, LegendsToolId } from './components/LegendsHubView';
import { CommandPalette } from './components/CommandPalette';
import { AcademyPresentationsView } from './components/AcademyPresentationsView';
import { ProUpgradeModal } from './components/ProUpgradeModal';
import { AdminPanelView } from './components/AdminPanelView';
import { FriendChatView } from './components/FriendChatView';
import { BrandLogo } from './components/BrandLogo';
import { SubscriptionProvider, useSubscription } from './context/SubscriptionContext';

function AppShell() {
  const { playerProfile, isAdmin, isAdminEmailMatch, user } = useAuth();
  const showAdminAccess = isAdmin || isAdminEmailMatch;
  const { isPro, openUpgrade } = useSubscription();
  const [profile, setProfile] = useState<UserProfile>(() => localChessStorage.loadProfile());
  const [games, setGames] = useState<SavedGame[]>(() => localChessStorage.loadGames());
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedTimeControl, setSelectedTimeControl] = useState<TimeControl>(TIME_CONTROLS[3]); // Rapid 10m
  const [activeBot, setActiveBot] = useState<BotProfile>(BOTS[1]); // Coach Reem
  const [reviewPgn, setReviewPgn] = useState<string>('');
  const [puzzleInitialMode, setPuzzleInitialMode] = useState<'rated' | 'rush'>('rated');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(true);
  const [zenMode, setZenMode] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [legendInitialTool, setLegendInitialTool] = useState<LegendsToolId>('mega50');

  const lang = profile.preferences.lang;
  const themeMode: 'dark' | 'light' = profile.preferences.themeMode === 'light' ? 'light' : 'dark';
  const isAr = lang === 'ar';

  // Mirror authenticated Firestore ratings/username/country/stats into active profile view
  useEffect(() => {
    if (!playerProfile) return;
    setProfile((prev) => ({
      ...prev,
      username: playerProfile.username || prev.username,
      countryCode: playerProfile.countryCode || prev.countryCode,
      ratings: {
        ...prev.ratings,
        rapid: playerProfile.eloRapid,
        blitz: playerProfile.eloBlitz,
        bullet: playerProfile.eloBullet,
      },
      stats: {
        ...prev.stats,
        wins: playerProfile.wins,
        losses: playerProfile.losses,
        draws: playerProfile.draws,
      },
    }));
  }, [playerProfile]);

  // Sync RTL/LTR, document language, theme class, and sound preferences
  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    const root = document.documentElement;
    root.classList.toggle('light', themeMode === 'light');
    root.classList.toggle('dark', themeMode === 'dark');
    setSoundEnabled(profile.preferences.soundEnabled);
    setSoundPack(profile.preferences.soundPack || 'wood');
  }, [lang, themeMode, profile.preferences.soundEnabled, profile.preferences.soundPack]);

  // Preload bundled Stockfish 19 Lite NNUE immediately on launch
  useEffect(() => {
    void stockfishService.init();
  }, []);

  // Persist profile & games
  useEffect(() => {
    localChessStorage.saveProfile(profile);
  }, [profile]);

  useEffect(() => {
    localChessStorage.saveGames(games);
  }, [games]);

  // Auto-open shared analysis link (?pgn=...) straight into Game Review 2.0
  useEffect(() => {
    const urlPgn = extractPgnFromUrl();
    if (urlPgn) {
      setReviewPgn(urlPgn);
      setActiveTab('review');
    }
  }, []);

  // Global keyboard shortcuts: Ctrl/Cmd+K (Command Palette), Z (Zen Mode), Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.isContentEditable;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        setPaletteOpen(false);
        setZenMode(false);
        return;
      }
      if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'z') {
        setZenMode((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const updateProfile = (updater: (prev: UserProfile) => UserProfile) => {
    setProfile((prev) => updater(prev));
  };

  const handleToggleLang = () => {
    updateProfile((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, lang: prev.preferences.lang === 'ar' ? 'en' : 'ar' },
    }));
  };

  const handleToggleTheme = () => {
    updateProfile((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        themeMode: prev.preferences.themeMode === 'light' ? 'dark' : 'light',
      },
    }));
  };

  const handleStartQuickPlay = (tc: TimeControl, botId?: string) => {
    setSelectedTimeControl(tc);
    if (botId) {
      setActiveBot(getBotById(botId));
    }
    setActiveTab('play');
  };

  const handleOpenOnline = (tc?: TimeControl) => {
    if (tc) setSelectedTimeControl(tc);
    setActiveTab('online');
  };

  const handleOpenPuzzles = (mode: 'rated' | 'rush' = 'rated') => {
    setPuzzleInitialMode(mode);
    setActiveTab('puzzles');
  };

  const handlePlayBot = (bot: BotProfile, customElo?: number) => {
    if (customElo) {
      setActiveBot({
        ...bot,
        elo: customElo,
        nameAr: `ستوكفيش 19 Lite · ${customElo}`,
        nameEn: `Stockfish 19 Lite · ${customElo}`,
        randomness: customElo >= 2600 ? 0.01 : customElo >= 1800 ? 0.1 : customElo >= 1100 ? 0.28 : 0.55,
      });
    } else {
      setActiveBot(bot);
    }
    setActiveTab('play');
  };

  const handleReviewGame = (pgn: string) => {
    setReviewPgn(pgn);
    setActiveTab('review');
  };

  const handleOpenLegendTool = (tool: LegendsToolId) => {
    setLegendInitialTool(tool);
    setActiveTab('legends');
  };

  const handleSaveGame = (game: SavedGame) => {
    setGames((prev) => [game, ...prev.filter((g) => g.id !== game.id)]);
  };

  const handleResetAll = () => {
    localChessStorage.resetAll();
    setProfile(localChessStorage.loadProfile());
    setGames(localChessStorage.loadGames());
  };

  return (
    <div className="min-h-screen w-full bg-[#050507] text-zinc-100 flex flex-col lg:flex-row">
      {/* Desktop Sidebar (right in RTL Arabic, left in LTR English) + Mobile Bottom Tab Bar */}
      {!zenMode && (
        <SidebarNav
          activeTab={activeTab}
          onSelect={setActiveTab}
          lang={lang}
          onToggleLang={handleToggleLang}
          themeMode={themeMode}
          onToggleTheme={handleToggleTheme}
          username={profile.username}
          avatarUrl={profile.avatarUrl}
          isSignedIn={Boolean(user)}
          isPro={isPro}
          isAdmin={showAdminAccess}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenUpgrade={() => openUpgrade('general')}
          onOpenCommandPalette={() => setPaletteOpen(true)}
        />
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Floating Exit Zen Mode Button */}
        {zenMode && (
          <button
            type="button"
            onClick={() => setZenMode(false)}
            className="fixed top-3 end-3 z-40 px-3 py-1.5 rounded-xl bg-[#0e0e13]/95 border border-white/20 text-xs font-bold text-white flex items-center gap-1.5 shadow-lg hover:bg-[#191920] cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5 text-zinc-200" />
            <span>{isAr ? 'خروج من التركيز (Z)' : 'Exit Zen (Z)'}</span>
          </button>
        )}

        {/* Mobile Slim Stealth Obsidian Header */}
        {!zenMode && (
          <header className="lg:hidden sticky top-0 z-30 h-12 px-3 bg-[#08080a]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex items-center gap-2 font-black text-white text-[15px] whitespace-nowrap cursor-pointer"
            >
              <BrandLogo size={26} className="shrink-0" />
              <span>{isAr ? 'شطرنج العرب' : 'ArabChess'}</span>
            </button>

            <div className="flex items-center gap-1.5">
              {showAdminAccess && (
                <button
                  type="button"
                  onClick={() => setActiveTab('admin')}
                  className="px-2.5 py-1 rounded-lg bg-white text-[#09090b] text-[10px] font-black cursor-pointer"
                >
                  {isAr ? 'لوحة الأدمن' : 'Admin'}
                </button>
              )}
              <PWAInstallButton lang={lang} variant="compact" />
              <button
                type="button"
                onClick={handleToggleTheme}
                className="p-1.5 rounded-lg bg-[#141418] border border-white/10 text-zinc-200 flex items-center justify-center cursor-pointer"
                aria-label={themeMode === 'dark' ? (isAr ? 'الوضع الفاتح' : 'Light Mode') : isAr ? 'الوضع الداكن' : 'Dark Mode'}
              >
                {themeMode === 'dark' ? <Sun className="w-3.5 h-3.5 text-zinc-300" /> : <Moon className="w-3.5 h-3.5 text-zinc-300" />}
              </button>
              <button
                type="button"
                onClick={handleToggleLang}
                className="px-2.5 py-1.5 rounded-lg bg-[#141418] border border-white/10 text-xs font-bold text-zinc-200 flex items-center gap-1 cursor-pointer"
              >
                <Globe className="w-3.5 h-3.5 text-zinc-300" />
                <span>{isAr ? 'EN' : 'AR'}</span>
              </button>
            </div>
          </header>
        )}

        <main className="flex-1 min-w-0">
          {activeTab === 'home' && (
            <DashboardView
              profile={profile}
              games={games}
              selectedTimeControl={selectedTimeControl}
              onSelectTimeControl={setSelectedTimeControl}
              onStartQuickPlay={handleStartQuickPlay}
              onOpenOnline={handleOpenOnline}
              onOpenLocal={() => setActiveTab('local')}
              onOpenTournaments={() => setActiveTab('tournaments')}
              onOpenBots={() => setActiveTab('bots')}
              onOpenPuzzles={() => handleOpenPuzzles('rated')}
              onOpenPuzzleRush={() => handleOpenPuzzles('rush')}
              onOpenLearn={() => setActiveTab('learn')}
              onOpenPresentations={() => setActiveTab('presentations')}
              onOpenOpenings={() => setActiveTab('openings')}
              onOpenVision={() => setActiveTab('vision')}
              onOpenLegendTool={handleOpenLegendTool}
              onReplayIntro={() => setShowIntro(true)}
              onReviewGame={handleReviewGame}
              onOpenProfile={() => setActiveTab('profile')}
              onOpenAdmin={showAdminAccess ? () => setActiveTab('admin') : undefined}
              lang={lang}
            />
          )}

          {activeTab === 'online' && (
            <OnlineView
              profile={profile}
              lang={lang}
              initialTimeControl={selectedTimeControl}
              onUpdateProfile={updateProfile}
              onSaveGame={handleSaveGame}
              onReviewGame={handleReviewGame}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}

          {activeTab === 'tournaments' && (
            <TournamentsView
              lang={lang}
              onPlayMatch={(tc) => handleOpenOnline(tc)}
            />
          )}

          {activeTab === 'play' && (
            <PlayView
              key={`${activeBot.id}-${activeBot.elo}-${selectedTimeControl.id}`}
              profile={profile}
              bot={activeBot}
              timeControl={selectedTimeControl}
              lang={lang}
              onUpdateProfile={updateProfile}
              onSaveGame={handleSaveGame}
              onReviewGame={handleReviewGame}
              onChangeBot={() => setActiveTab('bots')}
            />
          )}

          {activeTab === 'local' && (
            <LocalTwoPlayerView
              profile={profile}
              lang={lang}
              onUpdateProfile={updateProfile}
              onSaveGame={handleSaveGame}
              onReviewGame={handleReviewGame}
            />
          )}

          {activeTab === 'review' && (
            <ReviewView
              initialPgn={reviewPgn}
              profile={profile}
              lang={lang}
            />
          )}

          {activeTab === 'puzzles' && (
            <PuzzlesView
              profile={profile}
              lang={lang}
              initialMode={puzzleInitialMode}
              onUpdateProfile={updateProfile}
            />
          )}

          {activeTab === 'learn' && (
            <LearnView
              profile={profile}
              lang={lang}
              onUpdateProfile={updateProfile}
              onOpenOpenings={() => setActiveTab('openings')}
              onOpenVision={() => setActiveTab('vision')}
            />
          )}

          {activeTab === 'presentations' && (
            <AcademyPresentationsView
              profile={profile}
              lang={lang}
            />
          )}

          {activeTab === 'openings' && (
            <OpeningsView
              profile={profile}
              lang={lang}
              onAnalyzePgn={handleReviewGame}
            />
          )}

          {activeTab === 'vision' && (
            <SkillsLabView
              profile={profile}
              lang={lang}
            />
          )}

          {activeTab === 'bots' && (
            <BotsView
              lang={lang}
              selectedBotId={activeBot.id}
              onPlayBot={handlePlayBot}
            />
          )}

          {activeTab === 'legends' && (
            <LegendsHubView
              profile={profile}
              lang={lang}
              initialTool={legendInitialTool}
              onAnalyzePgn={handleReviewGame}
              onUpdateProfile={updateProfile}
            />
          )}

          {activeTab === 'chat' && (
            <FriendChatView
              lang={lang}
              onOpenAuth={() => setAuthModalOpen(true)}
              onOpenOnline={() => setActiveTab('online')}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              profile={profile}
              games={games}
              lang={lang}
              onUpdateProfile={updateProfile}
              onReviewGame={handleReviewGame}
              onResetAll={handleResetAll}
              onOpenAuth={() => setAuthModalOpen(true)}
              onReplayIntro={() => setShowIntro(true)}
              onOpenAdmin={showAdminAccess ? () => setActiveTab('admin') : undefined}
            />
          )}

          {activeTab === 'admin' && (
            <AdminPanelView lang={lang} onOpenAuth={() => setAuthModalOpen(true)} />
          )}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        lang={lang}
        zenMode={zenMode}
        onClose={() => setPaletteOpen(false)}
        onNavigate={setActiveTab}
        onOpenLegendTool={handleOpenLegendTool}
        onPlayBot={handlePlayBot}
        onReplayIntro={() => setShowIntro(true)}
        onToggleZen={() => setZenMode((v) => !v)}
        onToggleLang={handleToggleLang}
        onOpenUpgrade={() => openUpgrade('general')}
      />

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        lang={lang}
      />

      <ProUpgradeModal lang={lang} />

      {showIntro && (
        <IntroSplash
          lang={lang}
          soundEnabled={profile.preferences.soundEnabled}
          onFinish={() => setShowIntro(false)}
        />
      )}

      <OfflineIndicator lang={lang} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <SubscriptionProvider>
          <AppShell />
        </SubscriptionProvider>
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
