import React, { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Puzzle,
  Flame,
  Lightbulb,
  Timer,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Shuffle,
  Calendar,
  Hash,
  Sparkles,
  Trophy,
  Lock,
} from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';
import {
  formatPuzzleNumber,
  getDailyPuzzleId,
  getPuzzleById,
  getRandomPuzzleId,
  PUZZLE_THEMES,
  PuzzleThemeFilter,
  TOTAL_PUZZLES,
} from '../utils/puzzleGenerator';
import { BoardArrow, Language, TacticalPuzzle, UserProfile } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import {
  playCaptureSound,
  playCheckSound,
  playMoveSound,
  playPuzzleErrorSound,
  playPuzzleSuccessSound,
} from '../utils/sound';

interface PuzzlesViewProps {
  profile: UserProfile;
  lang: Language;
  initialMode?: 'rated' | 'rush';
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
}

export const PuzzlesView: React.FC<PuzzlesViewProps> = ({
  profile,
  lang,
  initialMode = 'rated',
  onUpdateProfile,
}) => {
  const isAr = lang === 'ar';
  const { canUseMovePrediction: isPro, openUpgrade } = useSubscription();
  const [mode, setMode] = useState<'rated' | 'rush'>(initialMode);
  const [themeFilter, setThemeFilter] = useState<PuzzleThemeFilter>('all');
  const [puzzleId, setPuzzleId] = useState<number>(1);
  const [jumpInput, setJumpInput] = useState<string>('1');
  const [puzzle, setPuzzle] = useState<TacticalPuzzle>(() => getPuzzleById(1, 'all'));
  const [step, setStep] = useState(0);
  const [fen, setFen] = useState(puzzle.fen);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [status, setStatus] = useState<'playing' | 'solved' | 'wrong'>('playing');
  const [hintArrow, setHintArrow] = useState<BoardArrow | null>(null);
  const [showHintText, setShowHintText] = useState(false);
  const [sessionStreak, setSessionStreak] = useState(0);
  const [celebratePulse, setCelebratePulse] = useState(false);

  // Puzzle Rush 3-minute mode
  const [rushActive, setRushActive] = useState(initialMode === 'rush');
  const [rushTime, setRushTime] = useState(180);
  const [rushScore, setRushScore] = useState(0);
  const [rushStrikes, setRushStrikes] = useState(0);
  const [rushEnded, setRushEnded] = useState(false);
  const [rushNewRecord, setRushNewRecord] = useState(false);

  const chessRef = useRef(new Chess(puzzle.fen));

  const loadPuzzleById = (nextId: number, filter: PuzzleThemeFilter = themeFilter) => {
    const safeId = Math.max(1, Math.min(TOTAL_PUZZLES, Math.floor(nextId || 1)));
    const nextPuzzle = getPuzzleById(safeId, filter);
    chessRef.current = new Chess(nextPuzzle.fen);
    setPuzzleId(safeId);
    setJumpInput(String(safeId));
    setPuzzle(nextPuzzle);
    setStep(0);
    setFen(nextPuzzle.fen);
    setLastMove(null);
    setStatus('playing');
    setHintArrow(null);
    setShowHintText(false);
  };

  useEffect(() => {
    if (mode !== 'rush' || !rushActive || rushEnded) return;
    const t = setInterval(() => {
      setRushTime((prev) => {
        if (prev <= 1) {
          setRushActive(false);
          setRushEnded(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [mode, rushActive, rushEnded]);

  useEffect(() => {
    if (initialMode === 'rush') {
      startRush();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialMode]);

  const startRush = () => {
    setMode('rush');
    setRushActive(true);
    setRushEnded(false);
    setRushNewRecord(false);
    setRushTime(180);
    setRushScore(0);
    setRushStrikes(0);
    setSessionStreak(0);
    loadPuzzleById(getRandomPuzzleId(themeFilter), themeFilter);
  };

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = jumpInput.replace(/[^0-9]/g, '');
    const parsed = Number(cleaned);
    if (!Number.isFinite(parsed) || parsed < 1) return;
    loadPuzzleById(Math.min(TOTAL_PUZZLES, parsed), themeFilter);
  };

  const handleThemeChange = (nextTheme: PuzzleThemeFilter) => {
    setThemeFilter(nextTheme);
    const nextId = nextTheme === 'all' ? 1 : getRandomPuzzleId(nextTheme);
    loadPuzzleById(nextId, nextTheme);
  };

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (status === 'solved' || (mode === 'rush' && (!rushActive || rushEnded))) return false;
    const expectedUci = puzzle.moves[step];
    if (!expectedUci) return false;
    const playedUci = `${from}${to}${promotion || ''}`;

    const isMatch =
      playedUci === expectedUci ||
      (expectedUci.length === 5 && playedUci.startsWith(expectedUci.slice(0, 4)));

    if (!isMatch) {
      setStatus('wrong');
      setSessionStreak(0);
      playPuzzleErrorSound();
      if (mode === 'rush') {
        const nextStrikes = rushStrikes + 1;
        setRushStrikes(nextStrikes);
        if (nextStrikes >= 3) {
          setRushActive(false);
          setRushEnded(true);
        }
      }
      setTimeout(() => {
        setStatus((curr) => (curr === 'wrong' ? 'playing' : curr));
      }, 900);
      return false;
    }

    try {
      const m = chessRef.current.move({
        from,
        to,
        promotion: promotion || (expectedUci.length === 5 ? expectedUci[4] : undefined),
      });
      if (!m) return false;
      setFen(chessRef.current.fen());
      setLastMove({ from, to });
      setHintArrow(null);
      if (m.san.includes('+') || m.san.includes('#')) playCheckSound();
      else if (m.captured) playCaptureSound();
      else playMoveSound();

      const nextStep = step + 1;
      if (nextStep >= puzzle.moves.length) {
        setStatus('solved');
        setSessionStreak((s) => s + 1);
        setCelebratePulse(true);
        setTimeout(() => setCelebratePulse(false), 1200);
        playPuzzleSuccessSound();

        if (mode === 'rush') {
          const nextScore = rushScore + 1;
          setRushScore(nextScore);
          if (nextScore > profile.stats.puzzleRushBest) {
            setRushNewRecord(true);
          }
          onUpdateProfile((prev) => ({
            ...prev,
            stats: {
              ...prev.stats,
              puzzlesSolved: prev.stats.puzzlesSolved + 1,
              puzzleRushBest: Math.max(prev.stats.puzzleRushBest, nextScore),
            },
          }));
          setTimeout(() => loadPuzzleById(getRandomPuzzleId(themeFilter), themeFilter), 600);
        } else {
          onUpdateProfile((prev) => ({
            ...prev,
            stats: { ...prev.stats, puzzlesSolved: prev.stats.puzzlesSolved + 1 },
          }));
        }
      } else {
        setStep(nextStep);
        setTimeout(() => {
          const replyUci = puzzle.moves[nextStep];
          if (!replyUci) return;
          try {
            const reply = chessRef.current.move({
              from: replyUci.slice(0, 2),
              to: replyUci.slice(2, 4),
              promotion: replyUci.length === 5 ? replyUci[4] : undefined,
            });
            if (reply) {
              setFen(chessRef.current.fen());
              setLastMove({ from: reply.from, to: reply.to });
              setStep(nextStep + 1);
              playMoveSound();
            }
          } catch {
            // ignore invalid reply
          }
        }, 420);
      }
      return true;
    } catch {
      return false;
    }
  };

  const revealHint = () => {
    if (!isPro) {
      openUpgrade('move-prediction');
      return;
    }
    const expected = puzzle.moves[step];
    if (!expected) return;
    setHintArrow({ from: expected.slice(0, 2), to: expected.slice(2, 4), color: '#f4f4f5' });
    setShowHintText(true);
  };

  const moverTurn = chessRef.current.turn();
  const NextIcon = isAr ? ArrowLeft : ArrowRight;

  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
              <Puzzle className="w-5 h-5 text-[#e6912c]" />
              <span>{isAr ? 'مليار لغز تكتيكي' : '1 Billion Tactical Puzzles'}</span>
            </h1>
            <span className="text-[11px] font-mono font-extrabold px-2 py-0.5 rounded bg-[#e6912c]/20 text-[#fbbf24] border border-[#e6912c]/40 tabular-nums">
              1,000,000,000
            </span>
          </div>
          <p className="text-xs text-[#a1a1aa] mt-0.5 tabular-nums">
            {isAr
              ? `تقييمك: ${profile.ratings.puzzles} · محلولة: ${profile.stats.puzzlesSolved} · أفضل سباق: ${profile.stats.puzzleRushBest} · تُولّد وتُفحص لحظياً بـ chess.js`
              : `Rating: ${profile.ratings.puzzles} · Solved: ${profile.stats.puzzlesSolved} · Rush Best: ${profile.stats.puzzleRushBest} · Verified on demand`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {sessionStreak > 0 && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#f7a825]/15 border border-[#f7a825]/40 text-[#fbbf24] text-xs font-extrabold flex items-center gap-1 tabular-nums">
              <Flame className="w-3.5 h-3.5 fill-[#f7a825]" />
              <span>{sessionStreak}</span>
            </div>
          )}
          <div className="flex items-center gap-1 p-1 bg-[#0d0d12] rounded-lg border border-white/5">
            <button
              type="button"
              onClick={() => {
                setMode('rated');
                setRushActive(false);
                setRushEnded(false);
                loadPuzzleById(puzzleId, themeFilter);
              }}
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                mode === 'rated' ? 'bg-[#16161c] text-white' : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              {isAr ? 'ألغاز تدريبية' : 'Practice'}
            </button>
            <button
              type="button"
              onClick={startRush}
              className={`px-3.5 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'rush' ? 'bg-[#e6912c] text-white' : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{isAr ? 'سباق 3 دقائق' : '3-Min Rush'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Theme Filters & Quick Jump */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {PUZZLE_THEMES.map((t) => {
            const active = themeFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleThemeChange(t.id)}
                className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#16161c] text-white border-white/30'
                    : 'bg-[#0d0d12] text-[#b9b6b0] border-white/5 hover:border-white/20'
                }`}
              >
                <span
                  className="inline-block w-2 h-2 rounded-full me-1.5"
                  style={{ backgroundColor: t.color }}
                />
                {isAr ? t.labelAr : t.labelEn}
              </button>
            );
          })}
        </div>

        {mode === 'rated' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <form onSubmit={handleJumpSubmit} className="flex items-center">
              <div className="relative flex items-center">
                <Hash className="w-3.5 h-3.5 text-[#a1a1aa] absolute start-2 pointer-events-none" />
                <input
                  type="text"
                  inputMode="numeric"
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                  placeholder="1..1000000000"
                  aria-label={isAr ? 'رقم اللغز' : 'Puzzle number'}
                  className="w-32 ps-6 pe-2 py-1.5 rounded-s-md bg-[#1f1e1b] border border-white/10 text-xs font-mono text-white focus:outline-none focus:border-[#e6912c]"
                />
              </div>
              <button
                type="submit"
                className="px-2.5 py-1.5 rounded-e-md bg-[#16161c] hover:bg-[#4c4843] border border-s-0 border-white/10 text-xs font-bold text-white cursor-pointer"
              >
                {isAr ? 'اذهب' : 'Go'}
              </button>
            </form>
            <button
              type="button"
              onClick={() => loadPuzzleById(getDailyPuzzleId(), 'all')}
              className="px-2.5 py-1.5 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer"
              title={isAr ? 'لغز اليوم' : 'Daily Puzzle'}
            >
              <Calendar className="w-3.5 h-3.5 text-[#e4e4e7]" />
              <span className="hidden sm:inline">{isAr ? 'اليوم' : 'Daily'}</span>
            </button>
            <button
              type="button"
              onClick={() => loadPuzzleById(getRandomPuzzleId(themeFilter), themeFilter)}
              className="px-2.5 py-1.5 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer"
              title={isAr ? 'لغز عشوائي' : 'Random Puzzle'}
            >
              <Shuffle className="w-3.5 h-3.5 text-[#5fa4c7]" />
              <span className="hidden sm:inline">{isAr ? 'عشوائي' : 'Random'}</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div
          className={`lg:col-span-7 max-w-[600px] mx-auto w-full rounded-lg transition-shadow ${
            celebratePulse ? 'ring-4 ring-[#e4e4e7]/60 shadow-[0_0_32px_rgba(129,182,76,0.45)]' : ''
          }`}
        >
          <ChessBoard
            fen={fen}
            theme={profile.preferences.boardTheme}
            pieceStyle={profile.preferences.pieceStyle || '2d'}
            showCoords={profile.preferences.showCoords}
            interactive={status !== 'solved' && !(mode === 'rush' && rushEnded)}
            playerColor={moverTurn}
            lastMove={lastMove}
            arrows={hintArrow ? [hintArrow] : []}
            onMove={handleMove}
          />
        </div>

        <div className="lg:col-span-5 space-y-3">
          {mode === 'rush' && (
            <div className="bg-[#0d0d12] rounded-lg p-4 border border-[#e6912c]/35 flex items-center justify-between tabular-nums">
              <div className="flex items-center gap-2 text-[#f4f4f5]">
                <Timer className="w-5 h-5" />
                <span className="font-mono text-2xl font-extrabold">
                  {Math.floor(rushTime / 60)}:{String(rushTime % 60).padStart(2, '0')}
                </span>
              </div>
              <div className="text-center">
                <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'النقاط' : 'Score'}</div>
                <div className="text-xl font-mono font-extrabold text-white">{rushScore}</div>
              </div>
              <div className="flex items-center gap-1">
                {[0, 1, 2].map((s) => (
                  <XCircle
                    key={s}
                    className={`w-5 h-5 ${s < rushStrikes ? 'text-[#ca3431]' : 'text-[#22201b]'}`}
                  />
                ))}
              </div>
            </div>
          )}

          <div className="bg-[#0d0d12] rounded-lg p-4 border border-white/5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs text-[#e6912c] font-bold">
                  {isAr ? puzzle.themeAr : puzzle.themeEn} · {puzzle.rating}
                </div>
                <h2 className="text-lg font-extrabold text-white truncate">
                  {isAr ? puzzle.titleAr : puzzle.titleEn}
                </h2>
              </div>
              <span className="text-xs text-[#a1a1aa] font-mono tabular-nums bg-[#1d1c1a] px-2 py-1 rounded border border-white/10 shrink-0">
                #{formatPuzzleNumber(puzzleId)}
              </span>
            </div>

            <div
              className={`rounded-md p-3 text-sm font-bold flex items-center gap-2 ${
                status === 'solved'
                  ? 'bg-[#e4e4e7]/20 text-[#f4f4f5]'
                  : status === 'wrong'
                  ? 'bg-[#ca3431]/20 text-[#ff8784]'
                  : 'bg-[#09090d] text-[#f0efe9]'
              }`}
            >
              {status === 'solved' ? (
                <>
                  <Sparkles className="w-5 h-5 shrink-0 text-[#f4f4f5]" />
                  <span>
                    {isAr
                      ? sessionStreak >= 3
                        ? `عبقرية! سلسلة ${sessionStreak} انتصارات متتالية!`
                        : 'إجابة عبقرية! أحسنت!'
                      : sessionStreak >= 3
                      ? `Brilliant! ${sessionStreak} in a row!`
                      : 'Solved! Great tactic!'}
                  </span>
                </>
              ) : status === 'wrong' ? (
                <>
                  <XCircle className="w-5 h-5 shrink-0" />
                  <span>{isAr ? 'ليست الأفضل — حاول مجدداً!' : 'Not quite—try again!'}</span>
                </>
              ) : (
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#e4e4e7] shrink-0" />
                  {moverTurn === 'w'
                    ? isAr
                      ? 'دور الأبيض للعب — اعثر على النقلة الحاسمة.'
                      : 'White to move — find the winning tactic.'
                    : isAr
                    ? 'دور الأسود للعب — اعثر على النقلة الحاسمة.'
                    : 'Black to move — find the winning tactic.'}
                </span>
              )}
            </div>

            {(showHintText || status === 'solved') && (
              <p className="text-xs leading-relaxed text-[#d4d4d8] bg-[#09090d] p-3 rounded-md">
                {status === 'solved'
                  ? isAr
                    ? puzzle.explanationAr
                    : puzzle.explanationEn
                  : isAr
                  ? puzzle.hintAr
                  : puzzle.hintEn}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={revealHint}
                className="flex-1 py-2.5 px-3 rounded-md chess-btn-secondary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {isPro ? (
                  <Lightbulb className="w-4 h-4 text-[#f4f4f5]" />
                ) : (
                  <Lock className="w-4 h-4 text-[#f4f4f5]" />
                )}
                <span>{isAr ? (isPro ? 'تلميح' : 'توقع النقلة (Pro)') : isPro ? 'Hint' : 'Hint (Pro)'}</span>
              </button>
              <button
                type="button"
                onClick={() => loadPuzzleById(puzzleId, themeFilter)}
                className="px-3 py-2.5 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer"
                aria-label="Reset puzzle"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {mode === 'rated' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    loadPuzzleById(
                      puzzleId >= TOTAL_PUZZLES ? 1 : puzzleId + 1,
                      themeFilter
                    )
                  }
                  className="py-3 rounded-md chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>{isAr ? 'اللغز التالي' : 'Next Puzzle'}</span>
                  <NextIcon className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => loadPuzzleById(getRandomPuzzleId(themeFilter), themeFilter)}
                  className="py-3 rounded-md chess-btn-secondary text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Shuffle className="w-4 h-4 text-[#5fa4c7]" />
                  <span>{isAr ? 'مفاجأة' : 'Surprise Me'}</span>
                </button>
              </div>
            )}

            {mode === 'rush' && rushEnded && (
              <div className="bg-[#1d1c1a] border border-[#f4f4f5]/40 rounded-lg p-4 text-center space-y-2.5">
                <Trophy className="w-8 h-8 text-[#f4f4f5] mx-auto" />
                <div className="text-base font-extrabold text-white">
                  {rushNewRecord
                    ? isAr
                      ? '🎉 رقم قياسي جديد!'
                      : '🎉 New Personal Record!'
                    : isAr
                    ? 'انتهى سباق الألغاز!'
                    : 'Puzzle Rush Complete!'}
                </div>
                <div className="text-2xl font-mono font-extrabold text-[#f4f4f5]">
                  {rushScore} {isAr ? 'لغز' : 'solved'}
                </div>
                <button
                  type="button"
                  onClick={startRush}
                  className="w-full py-3 rounded-md chess-btn-primary text-sm font-extrabold cursor-pointer"
                >
                  {isAr ? 'ابدأ سباقاً جديداً' : 'Play Rush Again'}
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
