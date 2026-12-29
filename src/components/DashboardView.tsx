import React, { useMemo } from 'react';
import {
  Flame,
  Users,
  Swords,
  Bot,
  GraduationCap,
  Puzzle,
  BarChart3,
  Trophy,
  ChevronLeft,
  ChevronRight,
  Crown,
  Zap,
  ShieldCheck,
  BookOpen,
  Star,
  Award,
  Crosshair,
  Sliders,
  Timer,
  Compass,
  Brain,
  Sparkles,
  Presentation,
  Lock,
} from 'lucide-react';
import type { LegendsToolId } from './LegendsHubView';
import { getCountryByCode } from '../data/countries';
import { TIME_CONTROLS, getBotById } from '../data/bots';
import { LESSONS } from '../data/puzzlesAndLessons';
import {
  formatPuzzleNumber,
  getDailyPuzzleId,
  getPuzzleById,
} from '../utils/puzzleGenerator';
import {
  AchievementBadge,
  computeAchievements,
  computePlayerLevel,
} from '../utils/achievements';
import { Language, SavedGame, TimeControl, UserProfile } from '../types/chess';
import { MiniBoard } from './ChessBoard';
import { BotAvatar } from './BotAvatar';
import { UserAvatar } from './UserAvatar';

interface DashboardViewProps {
  profile: UserProfile;
  games: SavedGame[];
  selectedTimeControl: TimeControl;
  onSelectTimeControl: (tc: TimeControl) => void;
  onStartQuickPlay: (tc: TimeControl, botId?: string) => void;
  onOpenOnline: (tc?: TimeControl) => void;
  onOpenLocal: () => void;
  onOpenTournaments: () => void;
  onOpenBots: () => void;
  onOpenPuzzles: () => void;
  onOpenPuzzleRush: () => void;
  onOpenLearn: () => void;
  onOpenPresentations?: () => void;
  onOpenOpenings: () => void;
  onOpenVision: () => void;
  onOpenLegendTool?: (tool: LegendsToolId) => void;
  onReplayIntro?: () => void;
  onReviewGame: (pgn: string) => void;
  onOpenProfile: () => void;
  onOpenAdmin?: () => void;
  lang: Language;
}

function renderBadgeIcon(icon: AchievementBadge['icon'], color: string) {
  const props = { className: 'w-4 h-4 shrink-0', style: { color } };
  switch (icon) {
    case 'trophy':
      return <Trophy {...props} />;
    case 'puzzle':
      return <Puzzle {...props} />;
    case 'flame':
      return <Flame {...props} />;
    case 'sword':
      return <Swords {...props} />;
    case 'crown':
      return <Crown {...props} />;
    case 'book':
      return <BookOpen {...props} />;
    case 'zap':
      return <Zap {...props} />;
    case 'star':
      return <Star {...props} />;
    default:
      return <ShieldCheck {...props} />;
  }
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  games,
  selectedTimeControl,
  onSelectTimeControl,
  onStartQuickPlay,
  onOpenOnline,
  onOpenLocal,
  onOpenTournaments,
  onOpenBots,
  onOpenPuzzles,
  onOpenPuzzleRush,
  onOpenLearn,
  onOpenPresentations,
  onOpenOpenings,
  onOpenVision,
  onOpenLegendTool,
  onReplayIntro,
  onReviewGame,
  onOpenProfile,
  onOpenAdmin,
  lang,
}) => {
  const isAr = lang === 'ar';
  const latestGame = games[0];
  const dailyPuzzleId = useMemo(() => getDailyPuzzleId(), []);
  const dailyPuzzle = useMemo(() => getPuzzleById(dailyPuzzleId, 'all'), [dailyPuzzleId]);
  const nextLesson =
    LESSONS.find((l) => !profile.stats.lessonsCompleted.includes(l.id)) || LESSONS[0];
  const levelInfo = useMemo(() => computePlayerLevel(profile, games), [profile, games]);
  const achievements = useMemo(() => computeAchievements(profile, games), [profile, games]);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const ArrowIcon = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-4 space-y-5 pb-24 lg:pb-10">
      {onOpenAdmin && (
        <div className="rounded-2xl border border-white/25 bg-gradient-to-l from-[#18181f] via-[#101014] to-[#0a0a0d] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-black text-white">
            <ShieldCheck className="w-4 h-4 text-white shrink-0" />
            <span>{isAr ? 'تم التعرف على حساب الإدارة — مركز التحكم جاهز' : 'Admin account detected — Console ready'}</span>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="chess-btn-primary px-4 py-1.5 rounded-xl text-xs font-black cursor-pointer"
          >
            {isAr ? 'فتح لوحة الأدمن' : 'Open Admin Panel'}
          </button>
        </div>
      )}

      {/* Slim Top User, Level & Streak Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenProfile}
          className="flex items-center gap-3 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <div
            className="rounded-md relative border"
            style={{ borderColor: `${levelInfo.accentHex}70` }}
          >
            <UserAvatar avatarUrl={profile.avatarUrl} username={profile.username} size="sm" />
            <span
              className="absolute -bottom-1.5 -end-1.5 text-[10px] font-mono font-extrabold px-1 rounded bg-[#09090d] border border-white/15 leading-tight"
              style={{ color: levelInfo.accentHex }}
            >
              {levelInfo.level}
            </span>
          </div>
          <div className="text-start">
            <div className="flex items-center gap-2">
              <span className="text-[15px] font-black text-[#f4f4f5]">{profile.username}</span>
              <span className="text-sm" aria-hidden="true">{getCountryByCode(profile.countryCode).flag}</span>
              <span
                className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-white/5"
                style={{ color: levelInfo.accentHex }}
              >
                {isAr ? levelInfo.titleAr : levelInfo.titleEn}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs text-[#a1a1aa] tabular-nums">
              <span>{isAr ? `سريع ${profile.ratings.rapid}` : `Rapid ${profile.ratings.rapid}`}</span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? `بليتز ${profile.ratings.blitz}` : `Blitz ${profile.ratings.blitz}`}</span>
              <span aria-hidden="true">·</span>
              <span>{isAr ? `بوليت ${profile.ratings.bullet}` : `Bullet ${profile.ratings.bullet}`}</span>
            </div>
          </div>
        </button>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 bg-[#0d0d12] px-3 py-1.5 rounded-lg border border-white/5">
            <Award className="w-4 h-4 text-[#f4f4f5]" />
            <div className="w-24">
              <div className="flex items-center justify-between text-[10px] text-[#a1a1aa] font-bold tabular-nums">
                <span>{isAr ? `المستوى ${levelInfo.level}` : `LVL ${levelInfo.level}`}</span>
                <span>{levelInfo.xp} XP</span>
              </div>
              <div className="w-full h-1.5 bg-[#16161c] rounded-full overflow-hidden mt-0.5">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${levelInfo.progressPct}%`, backgroundColor: levelInfo.accentHex }}
                />
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[#f0efe9] font-bold text-sm">
            <Flame className="w-5 h-5 text-[#f7a825] fill-[#f7a825]" />
            <span className="tabular-nums">
              {isAr ? `${profile.streakDays} أيام` : `${profile.streakDays}d`}
            </span>
          </div>
        </div>
      </div>

      {/* #1 HERO RIGHT IN THE PLAYER'S FACE: PLAY ONLINE */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#111115] via-[#0e0e13] to-[#08080a] border border-[#e4e4e7]/35 p-5 sm:p-7 flex flex-col justify-between gap-5 shadow-[0_18px_50px_rgba(0,0,0,0.65)]">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-[#e4e4e7]/15 border border-[#e4e4e7]/40 text-[#ffffff] text-[11px] font-black">
              <Users className="w-3.5 h-3.5" />
              <span>{isAr ? 'مواجهات حقيقية لحظياً · مانع غش مدمج' : 'Live Real Players · Anti-Cheat Active'}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-[#f4f4f5] tracking-tight leading-tight">
              {isAr ? 'العب أونلاين ضد لاعبين حقيقيين' : 'Play Online Against Real Players'}
            </h1>
            <p className="text-xs sm:text-sm text-[#d4d4d8] max-w-xl">
              {isAr
                ? 'اختر زمن المباراة واضغط ابدأ ليتم توصيلك فوراً بخصم حقيقي وتحديث تصنيفك بدقة FIDE.'
                : 'Pick your clock and jump straight into a real rated match with accurate FIDE Elo.'}
            </p>
          </div>

          <div className="space-y-3">
            {/* Quick Time Control Picks */}
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {TIME_CONTROLS.map((tc) => {
                const active = selectedTimeControl.id === tc.id;
                return (
                  <button
                    key={tc.id}
                    type="button"
                    onClick={() => onSelectTimeControl(tc)}
                    className={`py-2.5 px-2 rounded-lg text-xs font-extrabold whitespace-nowrap transition-all cursor-pointer border ${
                      active
                        ? 'bg-[#e4e4e7]/25 text-white border-[#e4e4e7] shadow-[0_0_0_1px_rgba(255,255,255,0.22)]'
                        : 'bg-[#08080b]/80 text-[#a1a1aa] border-white/10 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {isAr ? tc.labelAr : tc.labelEn}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                onClick={() => onOpenOnline(selectedTimeControl)}
                className="flex-1 py-4 px-5 rounded-lg text-lg font-extrabold chess-btn-primary flex items-center justify-center gap-2.5 cursor-pointer shadow-[0_6px_20px_rgba(255,255,255,0.22)]"
              >
                <Users className="w-5 h-5" />
                <span>
                  {isAr
                    ? `العب أونلاين الآن (${selectedTimeControl.labelAr})`
                    : `Play Online Now (${selectedTimeControl.labelEn})`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onStartQuickPlay(selectedTimeControl)}
                className="sm:w-auto py-3.5 px-4 rounded-lg chess-btn-secondary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Bot className="w-4 h-4 text-[#5fa4c7]" />
                <span>{isAr ? 'ضد الكمبيوتر' : 'vs Computer'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenLocal}
                className="sm:w-auto py-3.5 px-4 rounded-lg chess-btn-secondary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Users className="w-4 h-4 text-[#ffffff]" />
                <span>{isAr ? 'لاعبان (نفس الجهاز)' : '2 Players Local'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Legendary Arena Quick Cards beside Play Online */}
        <div className="xl:col-span-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-3">
          {/* Live Tournaments Card */}
          <button
            type="button"
            onClick={onOpenTournaments}
            className="w-full text-start p-4 rounded-xl bg-gradient-to-l from-[#121216] to-[#0d0d12] border border-[#f4f4f5]/40 hover:border-[#f4f4f5]/80 transition-colors flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-lg bg-[#f4f4f5]/15 flex items-center justify-center shrink-0">
                <Trophy className="w-6 h-6 text-[#f4f4f5]" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold text-white truncate">
                  {isAr ? 'البطولات الحية (Arena & Swiss)' : 'Live Tournaments'}
                </div>
                <div className="text-xs text-[#a1a1aa] truncate">
                  {isAr ? 'أنشئ بطولتك أو نافس لاعبين حقيقيين الآن' : 'Create or join real player arenas'}
                </div>
              </div>
            </div>
            <ArrowIcon className="w-5 h-5 text-[#f4f4f5] shrink-0" />
          </button>

          {/* 1 Billion Puzzles + Rush Card */}
          <div className="p-4 rounded-xl bg-gradient-to-l from-[#3b291a] to-[#0d0d12] border border-[#e6912c]/40 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-lg bg-[#e6912c]/15 flex items-center justify-center shrink-0">
                  <Puzzle className="w-6 h-6 text-[#e6912c]" />
                </div>
                <div className="min-w-0">
                  <div className="text-[15px] font-extrabold text-white flex items-center gap-1.5">
                    <span className="truncate">{isAr ? 'بنك المليار لغز' : '1B Puzzle Bank'}</span>
                    <span className="text-[10px] font-mono bg-[#e6912c]/25 text-[#fbbf24] px-1.5 py-0.5 rounded tabular-nums">
                      1,000,000,000
                    </span>
                  </div>
                  <div className="text-xs text-[#d9c7b6] truncate">
                    {isAr ? 'ألغاز متحقّق منها رياضياً + سباق 3 دقائق' : 'Verified tactics + 3-Min Rush'}
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onOpenPuzzles}
                className="py-2 px-2.5 rounded-md bg-[#16161c] hover:bg-[#4d4944] text-xs font-extrabold text-white cursor-pointer"
              >
                {isAr ? 'تصفّح الألغاز' : 'Solve Puzzles'}
              </button>
              <button
                type="button"
                onClick={onOpenPuzzleRush}
                className="py-2 px-2.5 rounded-md bg-[#e6912c] hover:bg-[#f19f3d] text-xs font-extrabold text-white flex items-center justify-center gap-1 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{isAr ? 'سباق 3 د' : '3-Min Rush'}</span>
              </button>
            </div>
          </div>

          {/* Stockfish 19 + Video Review Row */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenBots}
              className="p-3 rounded-xl bg-[#0d0d12] border border-white/10 hover:border-[#5fa4c7]/60 text-start transition-colors cursor-pointer space-y-1"
            >
              <Bot className="w-5 h-5 text-[#5fa4c7]" />
              <div className="text-xs font-extrabold text-white">
                {isAr ? 'Stockfish 19 Lite & الأساطير' : 'Stockfish 19 Lite & Bots'}
              </div>
              <div className="text-[10px] text-[#a1a1aa]">
                {isAr ? 'تال · فيشر · كاسباروف · كارلسن' : 'Tal · Fischer · Kasparov · Magnus'}
              </div>
            </button>
            <button
              type="button"
              onClick={() => onReviewGame(latestGame?.pgn || '')}
              className="p-3 rounded-xl bg-[#0d0d12] border border-white/10 hover:border-[#1baca6]/60 text-start transition-colors cursor-pointer space-y-1"
            >
              <BarChart3 className="w-5 h-5 text-[#1baca6]" />
              <div className="text-xs font-extrabold text-white">
                {isAr ? 'مراجعة PGN (مجاني 100%)' : 'PGN Review (100% Free)'}
              </div>
              <div className="text-[10px] text-[#e4e4e7] font-bold">
                {isAr ? 'كشف !! وأفضل 3 خطوط' : '!! Detection & Top 3 Lines'}
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* 3 Mini-Board Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Recent Game Review */}
        <div className="bg-[#0d0d12] rounded-lg p-3 border border-white/5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <MiniBoard
              fen={latestGame?.fen || 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3'}
              theme={profile.preferences.boardTheme}
            />
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <div className="text-[14px] font-bold text-white truncate">
                  {latestGame
                    ? isAr
                      ? `ضد ${latestGame.opponentNameAr}`
                      : `vs ${latestGame.opponentNameEn}`
                    : isAr
                    ? 'آخر مباراة'
                    : 'Recent Match'}
                </div>
                <div className="text-xs text-[#a1a1aa] tabular-nums">
                  {latestGame
                    ? `${latestGame.accuracyWhite ? `${latestGame.accuracyWhite}% · ` : ''}${
                        latestGame.result === 'win'
                          ? isAr
                            ? 'فوز'
                            : 'Win'
                          : latestGame.result === 'loss'
                          ? isAr
                            ? 'خسارة'
                            : 'Loss'
                          : isAr
                          ? 'تعادل'
                          : 'Draw'
                      }`
                    : isAr
                    ? 'جاهز للمراجعة'
                    : 'Ready to review'}
                </div>
              </div>
              {latestGame && <BotAvatar bot={getBotById(latestGame.opponentId)} size="sm" />}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onReviewGame(latestGame?.pgn || '')}
            className="w-full py-2.5 rounded-md chess-btn-secondary text-sm font-bold cursor-pointer"
          >
            {isAr ? 'مراجعة المباراة' : 'Game Review'}
          </button>
        </div>

        {/* Card 2: Next Lesson */}
        <div className="bg-[#0d0d12] rounded-lg p-3 border border-white/5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <MiniBoard fen={nextLesson.fen} theme={profile.preferences.boardTheme} />
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <div className="text-[14px] font-bold text-white truncate">
                  {isAr ? nextLesson.titleAr : nextLesson.titleEn}
                </div>
                <div className="text-xs text-[#5fa4c7] font-bold tabular-nums">
                  {isAr ? '1,000,000,000 درس · ' : '1,000,000,000 lessons · '}
                  {isAr ? nextLesson.categoryAr : nextLesson.categoryEn}
                </div>
              </div>
              <GraduationCap className="w-7 h-7 text-[#5fa4c7] shrink-0" />
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenLearn}
            className="w-full py-2.5 rounded-md chess-btn-secondary text-sm font-bold cursor-pointer"
          >
            {isAr ? 'دخول المليار درس' : 'Explore 1B Lessons'}
          </button>
        </div>

        {/* Card 3: Daily Puzzle from 1 Billion Bank */}
        <div className="bg-[#0d0d12] rounded-lg p-3 border border-white/5 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <MiniBoard fen={dailyPuzzle.fen} theme={profile.preferences.boardTheme} />
            <div className="space-y-1.5 px-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[14px] font-bold text-white truncate">
                  {isAr ? `لغز اليوم #${formatPuzzleNumber(dailyPuzzleId)}` : `Daily #${formatPuzzleNumber(dailyPuzzleId)}`}
                </span>
                <Puzzle className="w-5 h-5 text-[#e6912c] shrink-0" />
              </div>
              <div className="flex items-center justify-between text-xs text-[#a1a1aa] tabular-nums">
                <span>{profile.ratings.puzzles}</span>
                <span>
                  {isAr ? `${profile.stats.puzzlesSolved} محلولة` : `${profile.stats.puzzlesSolved} solved`}
                </span>
              </div>
              <div className="w-full h-2 bg-[#16161c] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#e6912c] rounded-full transition-all"
                  style={{ width: `${Math.min(100, (profile.stats.puzzlesSolved % 10) * 10 + 15)}%` }}
                />
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenPuzzles}
            className="w-full py-2.5 rounded-md chess-btn-secondary text-sm font-bold cursor-pointer"
          >
            {isAr ? 'حل لغز اليوم' : 'Solve Daily Puzzle'}
          </button>
        </div>
      </div>

      {/* New Training Suite: Openings Explorer + Chess Skills Lab + 1B Lessons */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={onOpenOpenings}
          className="text-start p-4 rounded-xl bg-[#0d0d12] border border-[#e4e4e7]/30 hover:border-[#e4e4e7]/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-[#e4e4e7]/15 flex items-center justify-center shrink-0">
              <BookOpen className="w-6 h-6 text-[#e4e4e7]" />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-extrabold text-white truncate">
                {isAr ? 'موسوعة الافتتاحيات والتدريب' : 'Openings Explorer & Drill'}
              </div>
              <div className="text-xs text-[#a1a1aa] truncate">
                {isAr ? '16 افتتاحاً عالمياً مع وضع حفظ وتحليل فوري' : '16 classic lines with practice drills & analysis'}
              </div>
            </div>
          </div>
          <ArrowIcon className="w-5 h-5 text-[#e4e4e7] shrink-0" />
        </button>

        <button
          type="button"
          onClick={onOpenVision}
          className="text-start p-4 rounded-xl bg-[#0d0d12] border border-[#e6912c]/30 hover:border-[#e6912c]/70 transition-colors flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-lg bg-[#e6912c]/15 flex items-center justify-center shrink-0">
              <Crosshair className="w-6 h-6 text-[#e6912c]" />
            </div>
            <div className="min-w-0">
              <div className="text-[15px] font-extrabold text-white truncate">
                {isAr ? 'مختبر المهارات والنهايات' : 'Skills Lab & Endgames'}
              </div>
              <div className="text-xs text-[#a1a1aa] truncate">
                {isAr ? 'سباق الإحداثيات · ألوان المربعات · نهايات ضد المحرك' : 'Coordinates race · Square colors · Endgame drills'}
              </div>
            </div>
          </div>
          <ArrowIcon className="w-5 h-5 text-[#e6912c] shrink-0" />
        </button>
      </section>

      {/* 1,000 Academy PowerPoint Presentations + 50 Legendary Features Vault */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {onOpenPresentations && (
          <button
            type="button"
            onClick={onOpenPresentations}
            className="w-full text-start p-4 rounded-xl bg-gradient-to-l from-[#121216] via-[#12100c] to-[#0d0d12] border border-[#f4f4f5]/45 hover:border-[#f4f4f5]/85 transition-colors flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-lg bg-[#f4f4f5]/20 flex items-center justify-center shrink-0">
                <Presentation className="w-6 h-6 text-[#f4f4f5]" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold text-white flex flex-wrap items-center gap-2">
                  <span className="truncate">
                    {isAr ? '1,000 عرض PowerPoint' : '1,000 PowerPoint Decks'}
                  </span>
                  <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[#f4f4f5] text-[#1c1b19] inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" />
                    <span>Gold</span>
                  </span>
                </div>
                <div className="text-xs text-[#a1a1aa] truncate">
                  {isAr
                    ? '6,000 شريحة + تحميل .pptx (تبدأ الباقات من $1.99)'
                    : '6,000 slides + .pptx export (plans from $1.99)'}
                </div>
              </div>
            </div>
            <ArrowIcon className="w-5 h-5 text-[#f4f4f5] shrink-0" />
          </button>
        )}

        {onOpenLegendTool && (
          <button
            type="button"
            onClick={() => onOpenLegendTool('mega50')}
            className="w-full text-start p-4 rounded-2xl bg-gradient-to-l from-[#121216] via-[#101015] to-[#0a0a0e] border border-[#e4e4e7]/40 hover:border-[#ffffff]/80 transition-colors flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[#e4e4e7]/15 border border-[#e4e4e7]/30 flex items-center justify-center shrink-0">
                <Sparkles className="w-6 h-6 text-[#ffffff]" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-black text-[#f4f4f5] flex flex-wrap items-center gap-2">
                  <span className="truncate">
                    {isAr ? 'قسم الأساطير · 50 ميزة إضافية' : 'Legends Hub · 50 Pro Tools'}
                  </span>
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded bg-[#e4e4e7] text-[#0c0a06] inline-flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" />
                    <span>{isAr ? 'مشتركين' : 'PRO'}</span>
                  </span>
                </div>
                <div className="text-xs text-[#b5ae9f] truncate">
                  {isAr
                    ? 'حاسبات، شطرنج 960، روليت الافتتاحيات، بومودورو وأدوات النوادي'
                    : 'Calculators, Chess960, Opening Roulette, Pomodoro & more'}
                </div>
              </div>
            </div>
            <ArrowIcon className="w-5 h-5 text-[#ffffff] shrink-0" />
          </button>
        )}
      </section>

      {/* Quick Arena Tools & Daily Pro Strip */}
      {onOpenLegendTool && (
        <section className="bg-[#0d0d12] rounded-xl p-4 border border-white/5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-extrabold text-white flex items-center gap-2">
              <Crown className="w-4 h-4 text-[#f4f4f5]" />
              <span>{isAr ? 'أدوات الأساطير السريعة' : 'Quick Legend Tools'}</span>
            </h2>
            {onReplayIntro && (
              <button
                type="button"
                onClick={onReplayIntro}
                className="text-xs font-bold text-[#f4f4f5] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isAr ? 'تشغيل الانترو' : 'Replay Intro'}</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {([
              { id: 'museum' as LegendsToolId, ar: 'المتحف الخالد', en: 'Immortal Games', icon: Crown, color: '#f4f4f5' },
              { id: 'editor' as LegendsToolId, ar: 'محرر FEN', en: 'Board Editor', icon: Sliders, color: '#5fa4c7' },
              { id: 'clock' as LegendsToolId, ar: 'ساعة البطولة', en: 'IRL Clock', icon: Timer, color: '#e4e4e7' },
              { id: 'knight' as LegendsToolId, ar: 'جولة الحصان', en: "Knight's Tour", icon: Compass, color: '#ffffff' },
              { id: 'iq' as LegendsToolId, ar: 'اختبار IQ', en: 'Chess IQ', icon: Brain, color: '#ff6ba8' },
            ]).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenLegendTool(item.id)}
                  className="p-3 rounded-lg bg-[#121218] hover:bg-[#16161c] border border-white/5 hover:border-white/15 flex items-center gap-2.5 text-start transition-colors cursor-pointer"
                >
                  <Icon className="w-4 h-4 shrink-0" {...{ style: { color: item.color } }} />
                  <span className="text-xs font-extrabold text-white truncate">
                    {isAr ? item.ar : item.en}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Achievements / Trophy Badges Shelf (100% Real Stats) */}
      <section className="bg-[#0d0d12] rounded-xl p-4 border border-white/5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[16px] font-extrabold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-[#f4f4f5]" />
            <span>{isAr ? 'الأوسمة والإنجازات الأسطورية' : 'Trophies & Achievements'}</span>
          </h2>
          <span className="text-xs font-mono font-bold text-[#a1a1aa] tabular-nums">
            {unlockedCount}/{achievements.length} {isAr ? 'مفتوح' : 'unlocked'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {achievements.slice(0, 6).map((b) => {
            const pct = Math.min(100, Math.round((b.current / b.target) * 100));
            return (
              <div
                key={b.id}
                className={`p-3 rounded-lg border transition-colors ${
                  b.unlocked
                    ? 'bg-[#121218] border-[#f4f4f5]/45'
                    : 'bg-[#09090d] border-white/5 opacity-80'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div
                    className="w-8 h-8 rounded-md flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: b.unlocked ? `${b.colorHex}25` : '#171510',
                    }}
                  >
                    {renderBadgeIcon(b.icon, b.unlocked ? b.colorHex : '#6d6963')}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-white truncate">
                        {isAr ? b.titleAr : b.titleEn}
                      </span>
                      <span className="text-[10px] font-mono text-[#a1a1aa] tabular-nums shrink-0">
                        {b.current}/{b.target}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#a1a1aa] truncate">
                      {isAr ? b.descAr : b.descEn}
                    </div>
                    <div className="w-full h-1.5 bg-[#16161c] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: b.unlocked ? b.colorHex : '#6d6963',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Bottom Row: Recent Games + Real Live Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-[#0d0d12] rounded-lg p-4 border border-white/5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-white">
              {isAr ? 'آخر المباريات' : 'Recent Games'}
            </h2>
            <button
              type="button"
              onClick={onOpenProfile}
              className="text-xs font-bold text-[#e4e4e7] hover:underline cursor-pointer"
            >
              {isAr ? 'عرض الأرشيف' : 'View archive'}
            </button>
          </div>

          {games.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#a1a1aa]">
              {isAr ? 'لا توجد مباريات محفوظة بعد. ابدأ مباراتك الأولى أونلاين!' : 'No saved games yet. Start your first online match!'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-[#a1a1aa] border-b border-white/5">
                    <th className="py-2 text-start font-semibold">{isAr ? 'المنافس' : 'Opponent'}</th>
                    <th className="py-2 text-center font-semibold">{isAr ? 'النتيجة' : 'Result'}</th>
                    <th className="py-2 text-center font-semibold">{isAr ? 'النقلات' : 'Moves'}</th>
                    <th className="py-2 text-end font-semibold">{isAr ? 'إجراء' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {games.slice(0, 5).map((g) => (
                    <tr key={g.id} className="hover:bg-white/[0.02]">
                      <td className="py-2.5">
                        <div className="flex items-center gap-2.5">
                          <BotAvatar bot={getBotById(g.opponentId)} size="sm" />
                          <div>
                            <div className="font-bold text-white leading-tight">
                              {isAr ? g.opponentNameAr : g.opponentNameEn}
                            </div>
                            <div className="text-xs text-[#a1a1aa] tabular-nums">
                              {g.opponentElo} · {isAr ? g.openingAr || g.category : g.openingEn || g.category}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 text-center font-bold">
                        <span
                          className={
                            g.result === 'win'
                              ? 'text-[#e4e4e7]'
                              : g.result === 'loss'
                              ? 'text-[#e06356]'
                              : 'text-[#d9c382]'
                          }
                        >
                          {g.result === 'win'
                            ? isAr
                              ? 'فوز'
                              : 'Win'
                            : g.result === 'loss'
                            ? isAr
                              ? 'خسارة'
                              : 'Loss'
                            : isAr
                            ? 'تعادل'
                            : 'Draw'}
                        </span>
                        <span className="ms-1.5 text-xs text-[#a1a1aa] tabular-nums">
                          ({g.ratingChange >= 0 ? `+${g.ratingChange}` : g.ratingChange})
                        </span>
                      </td>
                      <td className="py-2.5 text-center text-[#a1a1aa] tabular-nums">{g.movesCount}</td>
                      <td className="py-2.5 text-end">
                        <button
                          type="button"
                          onClick={() => onReviewGame(g.pgn)}
                          className="text-xs font-bold text-[#e4e4e7] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          {isAr ? 'تحليل' : 'Review'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Player's Own Real Stats */}
        <section className="lg:col-span-5 bg-[#0d0d12] rounded-lg p-4 border border-white/5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-extrabold text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#f4f4f5]" />
              <span>{isAr ? 'إحصائياتك الحقيقية' : 'Your Live Stats'}</span>
            </h2>
            <button
              type="button"
              onClick={onOpenProfile}
              className="text-xs font-bold text-[#e4e4e7] hover:underline cursor-pointer"
            >
              {isAr ? 'الملف الشخصي' : 'Profile'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5 tabular-nums">
            {[
              { labelAr: 'تصنيف سريع', labelEn: 'Rapid Elo', val: profile.ratings.rapid, color: '#e4e4e7' },
              { labelAr: 'تصنيف بليتز', labelEn: 'Blitz Elo', val: profile.ratings.blitz, color: '#f4f4f5' },
              { labelAr: 'تصنيف بوليت', labelEn: 'Bullet Elo', val: profile.ratings.bullet, color: '#e06356' },
              { labelAr: 'تصنيف الألغاز', labelEn: 'Puzzle Elo', val: profile.ratings.puzzles, color: '#5fa4c7' },
            ].map((item) => (
              <div
                key={item.labelEn}
                className="bg-[#121218] rounded-md p-3 border border-white/5"
              >
                <div className="text-[11px] font-bold text-[#a1a1aa]">
                  {isAr ? item.labelAr : item.labelEn}
                </div>
                <div
                  className="text-xl font-mono font-extrabold mt-0.5"
                  style={{ color: item.color }}
                >
                  {item.val}
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center bg-[#09090d] rounded-md p-3 border border-white/5 tabular-nums">
            <div>
              <div className="text-lg font-mono font-extrabold text-[#e4e4e7]">
                {profile.stats.wins}
              </div>
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'فوز' : 'Wins'}</div>
            </div>
            <div>
              <div className="text-lg font-mono font-extrabold text-[#d9c382]">
                {profile.stats.draws}
              </div>
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'تعادل' : 'Draws'}</div>
            </div>
            <div>
              <div className="text-lg font-mono font-extrabold text-[#e06356]">
                {profile.stats.losses}
              </div>
              <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'خسارة' : 'Losses'}</div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
