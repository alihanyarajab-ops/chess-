import React, { useEffect, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Crosshair,
  Palette,
  Flag,
  Play,
  RotateCcw,
  Trophy,
  Timer,
  CheckCircle2,
} from 'lucide-react';
import { Language, UserProfile } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { stockfishService } from '../engine/stockfishService';
import {
  playMoveSound,
  playPuzzleErrorSound,
  playPuzzleSuccessSound,
} from '../utils/sound';

interface SkillsLabViewProps {
  profile: UserProfile;
  lang: Language;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function randomSquare(): string {
  const f = FILES[Math.floor(Math.random() * 8)];
  const r = RANKS[Math.floor(Math.random() * 8)];
  return `${f}${r}`;
}

function isLightSquare(sq: string): boolean {
  const fi = FILES.indexOf(sq[0]);
  const ri = Number(sq[1]) - 1;
  return (fi + ri) % 2 === 1;
}

const ENDGAME_DRILLS = [
  {
    id: 'kqk',
    titleAr: 'الوزير والملك ضد ملك وحيد',
    titleEn: 'Queen & King vs Lone King',
    descAr: 'حاصر الملك الأسود في زاوية الرقعة وأنهِ المباراة بكش مات.',
    descEn: 'Box the enemy king into the edge and deliver checkmate cleanly.',
    fen: '4k3/8/8/8/8/8/4Q3/4K3 w - - 0 1',
  },
  {
    id: 'krk',
    titleAr: 'القلعة والملك ضد ملك وحيد',
    titleEn: 'Rook & King vs Lone King',
    descAr: 'قلّص مساحة الملك الأسود صفاً بعد صف حتى كش مات.',
    descEn: 'Push the king back rank by rank and finish with rook mate.',
    fen: '4k3/8/8/8/8/8/4R3/4K3 w - - 0 1',
  },
  {
    id: 'kpk',
    titleAr: 'نهاية الملك والبيدق (الترقية)',
    titleEn: 'King & Pawn Opposition',
    descAr: 'قُد ملكك أمام البيدق لتمهيد الطريق وترقيته إلى وزير.',
    descEn: 'Lead with your king ahead of the pawn and promote safely.',
    fen: '4k3/8/8/4P3/4K3/8/8/8 w - - 0 1',
  },
  {
    id: 'two-rooks',
    titleAr: 'مات السلّم بالقلعتين',
    titleEn: 'Two-Rook Ladder Mate',
    descAr: 'نسّق بين القلعتين لإغلاق الصفوف المتتالية والوصول إلى مات سريع.',
    descEn: 'Alternate both rooks to roll the enemy king straight off the board.',
    fen: '4k3/8/8/8/8/8/R6R/4K3 w - - 0 1',
  },
];

const BEST_VISION_KEY = 'arabchess_best_vision_v1';
const BEST_COLOR_KEY = 'arabchess_best_color_v1';

export const SkillsLabView: React.FC<SkillsLabViewProps> = ({ profile, lang }) => {
  const isAr = lang === 'ar';
  const [labTab, setLabTab] = useState<'vision' | 'colors' | 'endgames'>('vision');

  // --- Coordinates Vision Trainer ---
  const [visionActive, setVisionActive] = useState(false);
  const [visionTimeLeft, setVisionTimeLeft] = useState(30);
  const [visionTarget, setVisionTarget] = useState<string>('e4');
  const [visionScore, setVisionScore] = useState(0);
  const [visionStreak, setVisionStreak] = useState(0);
  const [visionFlipped, setVisionFlipped] = useState(false);
  const [visionShowCoords, setVisionShowCoords] = useState(false);
  const [visionFlash, setVisionFlash] = useState<{ sq: string; ok: boolean } | null>(null);
  const [bestVision, setBestVision] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_VISION_KEY) || 0);
    } catch {
      return 0;
    }
  });

  useEffect(() => {
    if (!visionActive) return;
    const t = window.setInterval(() => {
      setVisionTimeLeft((prev) => {
        if (prev <= 1) {
          setVisionActive(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [visionActive]);

  const startVision = () => {
    setVisionScore(0);
    setVisionStreak(0);
    setVisionTimeLeft(30);
    setVisionTarget(randomSquare());
    setVisionFlash(null);
    setVisionActive(true);
  };

  const handleVisionClick = (sq: string) => {
    if (!visionActive) return;
    const ok = sq === visionTarget;
    setVisionFlash({ sq, ok });
    window.setTimeout(() => setVisionFlash(null), 260);
    if (ok) {
      playPuzzleSuccessSound();
      const nextScore = visionScore + 1;
      setVisionScore(nextScore);
      setVisionStreak((s) => s + 1);
      if (nextScore > bestVision) {
        setBestVision(nextScore);
        try {
          localStorage.setItem(BEST_VISION_KEY, String(nextScore));
        } catch {
          // ignore
        }
      }
      setVisionTarget(randomSquare());
    } else {
      playPuzzleErrorSound();
      setVisionStreak(0);
    }
  };

  // --- Square Color Quiz ---
  const [colorTarget, setColorTarget] = useState<string>(() => randomSquare());
  const [colorScore, setColorScore] = useState(0);
  const [colorStreak, setColorStreak] = useState(0);
  const [colorFeedback, setColorFeedback] = useState<'idle' | 'ok' | 'wrong'>('idle');
  const [bestColor, setBestColor] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_COLOR_KEY) || 0);
    } catch {
      return 0;
    }
  });

  const answerColor = (guessLight: boolean) => {
    const correct = isLightSquare(colorTarget) === guessLight;
    if (correct) {
      playPuzzleSuccessSound();
      const next = colorScore + 1;
      setColorScore(next);
      const nextStreak = colorStreak + 1;
      setColorStreak(nextStreak);
      if (nextStreak > bestColor) {
        setBestColor(nextStreak);
        try {
          localStorage.setItem(BEST_COLOR_KEY, String(nextStreak));
        } catch {
          // ignore
        }
      }
      setColorFeedback('ok');
      setColorTarget(randomSquare());
    } else {
      playPuzzleErrorSound();
      setColorStreak(0);
      setColorFeedback('wrong');
    }
    window.setTimeout(() => setColorFeedback('idle'), 550);
  };

  // --- Interactive Endgame Drills vs Stockfish 19 Lite ---
  const [drillIdx, setDrillIdx] = useState(0);
  const activeDrill = ENDGAME_DRILLS[drillIdx];
  const drillChessRef = useRef(new Chess(activeDrill.fen));
  const [drillFen, setDrillFen] = useState(activeDrill.fen);
  const [drillLastMove, setDrillLastMove] = useState<{ from: string; to: string } | null>(null);
  const [drillStatus, setDrillStatus] = useState<'playing' | 'thinking' | 'won' | 'draw'>('playing');

  const resetDrill = (index = drillIdx) => {
    setDrillIdx(index);
    const next = ENDGAME_DRILLS[index];
    drillChessRef.current = new Chess(next.fen);
    setDrillFen(next.fen);
    setDrillLastMove(null);
    setDrillStatus('playing');
  };

  const handleDrillMove = (from: string, to: string, promotion?: string): boolean => {
    if (drillStatus !== 'playing') return false;
    const game = drillChessRef.current;
    try {
      const m = game.move({ from, to, promotion: promotion || 'q' });
      if (!m) return false;
      setDrillFen(game.fen());
      setDrillLastMove({ from: m.from, to: m.to });
      playMoveSound();

      if (game.isCheckmate()) {
        setDrillStatus('won');
        playPuzzleSuccessSound();
        return true;
      }
      if (game.isDraw() || game.isStalemate()) {
        setDrillStatus('draw');
        return true;
      }

      setDrillStatus('thinking');
      const fenNow = game.fen();
      void stockfishService.getBestMove(fenNow, 2100, 0.05).then((uci) => {
        if (!uci || drillChessRef.current.fen() !== fenNow) {
          setDrillStatus('playing');
          return;
        }
        try {
          const reply = drillChessRef.current.move({
            from: uci.slice(0, 2),
            to: uci.slice(2, 4),
            promotion: uci.length > 4 ? uci[4] : undefined,
          });
          if (reply) {
            setDrillFen(drillChessRef.current.fen());
            setDrillLastMove({ from: reply.from, to: reply.to });
            playMoveSound();
          }
          if (drillChessRef.current.isDraw() || drillChessRef.current.isStalemate()) {
            setDrillStatus('draw');
          } else {
            setDrillStatus('playing');
          }
        } catch {
          setDrillStatus('playing');
        }
      });
      return true;
    } catch {
      return false;
    }
  };

  const boardFiles = visionFlipped ? [...FILES].reverse() : FILES;
  const boardRanks = visionFlipped ? [...RANKS].reverse() : RANKS;

  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Crosshair className="w-6 h-6 text-[#e6912c]" />
            <span>{isAr ? 'مختبر مهارات الشطرنج' : 'Chess Skills Lab'}</span>
          </h1>
          <p className="text-xs text-[#a1a1aa]">
            {isAr
              ? 'ارفع سرعتك في قراءة الرقعة وأتقن النهايات الكلاسيكية ضد Stockfish 19 Lite.'
              : 'Sharpen board vision, blindfold square colors, and endgame conversion vs Stockfish 19 Lite.'}
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#0d0d12] rounded-lg border border-white/5">
          {[
            { id: 'vision' as const, ar: 'الإحداثيات', en: 'Vision', icon: Crosshair },
            { id: 'colors' as const, ar: 'ألوان المربعات', en: 'Square Colors', icon: Palette },
            { id: 'endgames' as const, ar: 'مختبر النهايات', en: 'Endgames', icon: Flag },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = labTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLabTab(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  active ? 'bg-[#16161c] text-white' : 'text-[#a1a1aa] hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isAr ? tab.ar : tab.en}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Coordinates Vision Trainer */}
      {labTab === 'vision' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-7 max-w-[520px] mx-auto w-full">
            <div className="relative aspect-square w-full grid grid-cols-8 grid-rows-8 rounded-lg overflow-hidden border border-white/10 select-none">
              {boardRanks.map((rank, rIdx) =>
                boardFiles.map((file, fIdx) => {
                  const sq = `${file}${rank}`;
                  const light = isLightSquare(sq);
                  const flashed = visionFlash?.sq === sq;
                  return (
                    <button
                      key={sq}
                      type="button"
                      onClick={() => handleVisionClick(sq)}
                      className={`relative w-full h-full flex items-center justify-center transition-colors cursor-pointer ${
                        flashed
                          ? visionFlash!.ok
                            ? 'bg-[#e4e4e7]'
                            : 'bg-[#ca3431]'
                          : light
                          ? 'bg-[#eeeed2] hover:bg-[#dfe6b8]'
                          : 'bg-[#769656] hover:bg-[#668449]'
                      }`}
                    >
                      {visionShowCoords && fIdx === 0 && (
                        <span
                          className={`absolute top-0.5 start-1 text-[10px] font-bold ${
                            light ? 'text-[#769656]' : 'text-[#eeeed2]'
                          }`}
                        >
                          {rank}
                        </span>
                      )}
                      {visionShowCoords && rIdx === 7 && (
                        <span
                          className={`absolute bottom-0.5 end-1 text-[10px] font-bold ${
                            light ? 'text-[#769656]' : 'text-[#eeeed2]'
                          }`}
                        >
                          {file}
                        </span>
                      )}
                    </button>
                  );
                })
              )}

              {visionActive && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <span className="px-5 py-2 rounded-xl bg-black/55 backdrop-blur-xs text-4xl sm:text-5xl font-mono font-extrabold text-white tracking-wider drop-shadow-lg">
                    {visionTarget}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0d0d12] rounded-xl p-5 border border-white/5 space-y-4">
            <h2 className="text-lg font-extrabold text-white">
              {isAr ? 'سباق قراءة الإحداثيات (30 ثانية)' : '30-Second Coordinates Race'}
            </h2>
            <p className="text-xs text-[#a1a1aa]">
              {isAr
                ? 'اضغط على المربع المطلوب في أسرع وقت ممكن لتقوية رؤيتك للشطرنج دون تفكير.'
                : 'Click the called square as fast as you can to build instant board vision.'}
            </p>

            <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
              <div className="bg-[#1f1e1b] p-3 rounded-lg">
                <div className="text-[11px] text-[#a1a1aa] flex items-center justify-center gap-1">
                  <Timer className="w-3.5 h-3.5 text-[#f4f4f5]" />
                  <span>{isAr ? 'الوقت' : 'Time'}</span>
                </div>
                <div className="text-2xl font-mono font-extrabold text-white mt-0.5">
                  {visionTimeLeft}s
                </div>
              </div>
              <div className="bg-[#1f1e1b] p-3 rounded-lg">
                <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'النقاط' : 'Score'}</div>
                <div className="text-2xl font-mono font-extrabold text-[#e4e4e7] mt-0.5">
                  {visionScore}
                </div>
              </div>
              <div className="bg-[#1f1e1b] p-3 rounded-lg">
                <div className="text-[11px] text-[#a1a1aa] flex items-center justify-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-[#f4f4f5]" />
                  <span>{isAr ? 'الأفضل' : 'Best'}</span>
                </div>
                <div className="text-2xl font-mono font-extrabold text-[#f4f4f5] mt-0.5">
                  {bestVision}
                </div>
              </div>
            </div>

            {visionActive && (
              <div className="text-xs text-[#a1a1aa] font-bold tabular-nums">
                {isAr ? `السلسلة الحالية: ${visionStreak}` : `Current streak: ${visionStreak}`}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setVisionFlipped((f) => !f)}
                className="py-2 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer"
              >
                {visionFlipped ? (isAr ? 'منظور الأسود' : 'Black view') : (isAr ? 'منظور الأبيض' : 'White view')}
              </button>
              <button
                type="button"
                onClick={() => setVisionShowCoords((c) => !c)}
                className="py-2 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer"
              >
                {visionShowCoords ? (isAr ? 'إخفاء الحروف' : 'Hide coords') : (isAr ? 'إظهار الحروف' : 'Show coords')}
              </button>
            </div>

            <button
              type="button"
              onClick={startVision}
              className="w-full py-3 rounded-lg chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>{visionActive ? (isAr ? 'إعادة السباق' : 'Restart Race') : (isAr ? 'ابدأ التحدي الآن' : 'Start Challenge')}</span>
            </button>
          </div>
        </div>
      )}

      {/* 2. Square Color Quiz */}
      {labTab === 'colors' && (
        <div className="max-w-[540px] mx-auto bg-[#0d0d12] rounded-xl p-6 border border-white/5 space-y-5 text-center">
          <h2 className="text-lg font-extrabold text-white">
            {isAr ? 'ما هو لون هذا المربع؟' : 'What color is this square?'}
          </h2>
          <div className="text-6xl font-mono font-extrabold text-white tracking-wider py-4 rounded-xl bg-[#08080b] border border-white/10">
            {colorTarget}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => answerColor(true)}
              className="py-5 rounded-xl bg-[#eeeed2] hover:bg-[#f6f6df] text-[#0d0d12] text-base font-extrabold cursor-pointer transition-transform active:scale-95"
            >
              {isAr ? 'مربع فاتح' : 'Light Square'}
            </button>
            <button
              type="button"
              onClick={() => answerColor(false)}
              className="py-5 rounded-xl bg-[#16161c] hover:bg-[#4c4843] text-white text-base font-extrabold border border-white/15 cursor-pointer transition-transform active:scale-95"
            >
              {isAr ? 'مربع داكن' : 'Dark Square'}
            </button>
          </div>

          {colorFeedback === 'ok' && (
            <div className="text-xs font-bold text-[#e4e4e7]">
              {isAr ? 'إجابة صحيحة! أحسنت.' : 'Spot on! Keep going.'}
            </div>
          )}
          {colorFeedback === 'wrong' && (
            <div className="text-xs font-bold text-[#ff8784]">
              {isAr
                ? `خطأ! ${colorTarget} مربع ${isLightSquare(colorTarget) ? 'فاتح' : 'داكن'}.`
                : `Nope! ${colorTarget} is a ${isLightSquare(colorTarget) ? 'light' : 'dark'} square.`}
            </div>
          )}

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/5 tabular-nums text-xs">
            <div>
              <div className="text-[#a1a1aa]">{isAr ? 'الصحيحة' : 'Score'}</div>
              <div className="text-xl font-mono font-extrabold text-white">{colorScore}</div>
            </div>
            <div>
              <div className="text-[#a1a1aa]">{isAr ? 'السلسلة' : 'Streak'}</div>
              <div className="text-xl font-mono font-extrabold text-[#e4e4e7]">{colorStreak}</div>
            </div>
            <div>
              <div className="text-[#a1a1aa]">{isAr ? 'أفضل سلسلة' : 'Best Streak'}</div>
              <div className="text-xl font-mono font-extrabold text-[#f4f4f5]">{bestColor}</div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Interactive Endgame Drills vs Stockfish 19 Lite */}
      {labTab === 'endgames' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-4 space-y-2">
            {ENDGAME_DRILLS.map((d, idx) => (
              <button
                key={d.id}
                type="button"
                onClick={() => resetDrill(idx)}
                className={`w-full text-start p-3.5 rounded-lg border transition-colors cursor-pointer ${
                  idx === drillIdx
                    ? 'bg-[#16161c] border-[#c084fc]'
                    : 'bg-[#0d0d12] border-white/5 hover:bg-[#121218]'
                }`}
              >
                <div className="text-sm font-extrabold text-white">
                  {isAr ? d.titleAr : d.titleEn}
                </div>
                <div className="text-xs text-[#a1a1aa] mt-1">
                  {isAr ? d.descAr : d.descEn}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-5 max-w-[520px] mx-auto w-full">
            <ChessBoard
              fen={drillFen}
              theme={profile.preferences.boardTheme}
              pieceStyle={profile.preferences.pieceStyle || '2d'}
              showCoords={profile.preferences.showCoords}
              interactive={drillStatus === 'playing'}
              playerColor="w"
              lastMove={drillLastMove}
              onMove={handleDrillMove}
            />
          </div>

          <div className="lg:col-span-3 bg-[#0d0d12] rounded-xl p-4 border border-white/5 space-y-3">
            <h2 className="text-base font-extrabold text-white">
              {isAr ? activeDrill.titleAr : activeDrill.titleEn}
            </h2>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              {isAr ? activeDrill.descAr : activeDrill.descEn}
            </p>
            <div className="text-xs font-bold text-[#c084fc]">
              {drillStatus === 'thinking'
                ? isAr ? 'Stockfish 19 Lite يفكّر...' : 'Stockfish 19 Lite thinking...'
                : drillStatus === 'won'
                ? isAr ? 'أحسنت! حققت كش مات نظيفاً!' : 'Checkmate! Clean conversion!'
                : drillStatus === 'draw'
                ? isAr ? 'انتهت بالتعادل — حاول مرة أخرى للفوز!' : 'Draw — try again for the win!'
                : isAr ? 'دورك للعب (غير مصنّفة)' : 'Your turn (unrated practice)'}
            </div>
            {drillStatus === 'won' && (
              <div className="p-2.5 rounded-md bg-[#e4e4e7]/20 text-[#ffffff] text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'نهاية متقنة!' : 'Endgame mastered!'}</span>
              </div>
            )}
            <button
              type="button"
              onClick={() => resetDrill(drillIdx)}
              className="w-full py-2.5 rounded-md chess-btn-secondary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{isAr ? 'إعادة التمرين' : 'Reset Drill'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
