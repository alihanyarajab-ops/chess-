import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  Play,
  RotateCcw,
  Lightbulb,
  BarChart3,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { OPENINGS_LIBRARY, OpeningRepertoireItem } from '../data/openingsLibrary';
import { Language, UserProfile } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import {
  playMoveSound,
  playPuzzleErrorSound,
  playPuzzleSuccessSound,
} from '../utils/sound';

interface OpeningsViewProps {
  profile: UserProfile;
  lang: Language;
  onAnalyzePgn: (pgn: string) => void;
}

function buildLineSnapshots(movesSan: string[]) {
  const c = new Chess();
  const fens: string[] = [c.fen()];
  const lastMoves: Array<{ from: string; to: string } | null> = [null];
  const ucis: string[] = [];
  for (const san of movesSan) {
    const m = c.move(san);
    if (!m) break;
    fens.push(c.fen());
    lastMoves.push({ from: m.from, to: m.to });
    ucis.push(`${m.from}${m.to}${m.promotion || ''}`);
  }
  return { fens, lastMoves, ucis, pgn: c.pgn() };
}

export const OpeningsView: React.FC<OpeningsViewProps> = ({
  profile,
  lang,
  onAnalyzePgn,
}) => {
  const isAr = lang === 'ar';
  const [sideFilter, setSideFilter] = useState<'all' | 'w' | 'b'>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState(OPENINGS_LIBRARY[0].id);
  const [mode, setMode] = useState<'study' | 'drill'>('study');
  const [ply, setPly] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [drillFeedback, setDrillFeedback] = useState<'idle' | 'ok' | 'wrong' | 'done'>('idle');
  const replyTimerRef = useRef<number | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OPENINGS_LIBRARY.filter((op) => {
      if (sideFilter !== 'all' && op.side !== sideFilter) return false;
      if (!q) return true;
      return (
        op.nameAr.toLowerCase().includes(q) ||
        op.nameEn.toLowerCase().includes(q) ||
        op.eco.toLowerCase().includes(q)
      );
    });
  }, [sideFilter, query]);

  const opening: OpeningRepertoireItem = useMemo(
    () => OPENINGS_LIBRARY.find((o) => o.id === selectedId) || OPENINGS_LIBRARY[0],
    [selectedId]
  );

  const line = useMemo(() => buildLineSnapshots(opening.movesSan), [opening]);

  useEffect(() => {
    return () => {
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  const clearTimer = () => {
    if (replyTimerRef.current) {
      window.clearTimeout(replyTimerRef.current);
      replyTimerRef.current = null;
    }
  };

  const selectOpening = (op: OpeningRepertoireItem) => {
    clearTimer();
    setSelectedId(op.id);
    setMode('study');
    setPly(0);
    setShowHint(false);
    setDrillFeedback('idle');
  };

  const startDrill = () => {
    clearTimer();
    setMode('drill');
    setShowHint(false);
    setDrillFeedback('idle');
    // If drilling a Black opening, auto-play White's first move
    if (opening.side === 'b' && line.fens.length > 1) {
      setPly(1);
    } else {
      setPly(0);
    }
  };

  const currentFen = line.fens[Math.min(ply, line.fens.length - 1)];
  const currentLastMove = line.lastMoves[Math.min(ply, line.lastMoves.length - 1)];
  const expectedUci = ply < line.ucis.length ? line.ucis[ply] : null;
  const isPlayerTurnInDrill =
    mode === 'drill' &&
    drillFeedback !== 'done' &&
    expectedUci !== null &&
    ((opening.side === 'w' && ply % 2 === 0) || (opening.side === 'b' && ply % 2 === 1));

  const handleDrillMove = (from: string, to: string, promotion?: string): boolean => {
    if (!isPlayerTurnInDrill || !expectedUci) return false;
    const uci = `${from}${to}${promotion || ''}`;
    if (!uci.startsWith(expectedUci.slice(0, 4))) {
      setDrillFeedback('wrong');
      playPuzzleErrorSound();
      window.setTimeout(() => setDrillFeedback((f) => (f === 'wrong' ? 'idle' : f)), 900);
      return false;
    }

    const nextPly = ply + 1;
    setPly(nextPly);
    setShowHint(false);
    playMoveSound();

    if (nextPly >= line.ucis.length) {
      setDrillFeedback('done');
      playPuzzleSuccessSound();
      return true;
    }

    setDrillFeedback('ok');
    clearTimer();
    replyTimerRef.current = window.setTimeout(() => {
      const afterOpp = nextPly + 1;
      setPly(afterOpp);
      playMoveSound();
      if (afterOpp >= line.ucis.length) {
        setDrillFeedback('done');
        playPuzzleSuccessSound();
      } else {
        setDrillFeedback('idle');
      }
    }, 450);
    return true;
  };

  const hintArrow =
    showHint && expectedUci && expectedUci.length >= 4
      ? [{ from: expectedUci.slice(0, 2), to: expectedUci.slice(2, 4), color: '#e4e4e7' }]
      : [];

  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="w-full max-w-[1220px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#e4e4e7]" />
            <span>{isAr ? 'موسوعة الافتتاحيات والتدريب' : 'Openings Explorer & Drill'}</span>
          </h1>
          <p className="text-xs text-[#a1a1aa]">
            {isAr
              ? 'تصفّح أشهر افتتاحيات أبطال العالم، احفظ الخطط الرئيسية، وتدرّب عليها من الذاكرة.'
              : 'Browse classic world-championship openings, study core plans, and drill them from memory.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onAnalyzePgn(line.pgn)}
          className="px-3.5 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <BarChart3 className="w-4 h-4 text-[#1baca6]" />
          <span>{isAr ? 'تحليل بـ Stockfish 19 Lite' : 'Analyze in Stockfish 19 Lite'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0d0d12] p-3 rounded-xl border border-white/5">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'all' as const, ar: 'الكل', en: 'All' },
            { id: 'w' as const, ar: 'للأبيض', en: 'White' },
            { id: 'b' as const, ar: 'للأسود', en: 'Black' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSideFilter(item.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap transition-colors ${
                sideFilter === item.id
                  ? 'bg-[#16161c] text-white border border-white/15'
                  : 'text-[#a1a1aa] hover:bg-white/5 hover:text-white border border-transparent'
              }`}
            >
              {isAr ? item.ar : item.en}
            </button>
          ))}
        </div>

        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-[#a1a1aa] absolute start-2.5 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isAr ? 'ابحث باسم الافتتاح أو ECO...' : 'Search opening or ECO...'}
            className="w-full sm:w-64 ps-8 pe-3 py-1.5 rounded-md bg-[#08080b] border border-white/10 text-xs text-white placeholder-[#7d7973] focus:outline-none focus:border-[#e4e4e7]"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Openings List */}
        <div className="lg:col-span-4 space-y-2 max-h-[540px] overflow-y-auto pe-1 order-2 lg:order-1">
          {filtered.map((op) => {
            const active = op.id === opening.id;
            return (
              <button
                key={op.id}
                type="button"
                onClick={() => selectOpening(op)}
                className={`w-full text-start p-3 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#16161c] border-[#e4e4e7]'
                    : 'bg-[#0d0d12] border-white/5 hover:bg-[#121218]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#a1a1aa]">
                  <span className="font-mono font-bold text-[#e4e4e7]">
                    {op.eco} · {op.side === 'w' ? (isAr ? 'أبيض' : 'White') : (isAr ? 'أسود' : 'Black')}
                  </span>
                  <span>{isAr ? op.styleAr : op.styleEn}</span>
                </div>
                <div className="text-sm font-extrabold text-white mt-0.5">
                  {isAr ? op.nameAr : op.nameEn}
                </div>
                <div className="text-[11px] text-[#a1a1aa] mt-1 font-mono truncate" dir="ltr">
                  {op.movesSan.slice(0, 6).join(' ')}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Board + Controls */}
        <div className="lg:col-span-5 max-w-[540px] mx-auto w-full space-y-3 order-1 lg:order-2">
          <ChessBoard
            fen={currentFen}
            flipped={opening.side === 'b'}
            theme={profile.preferences.boardTheme}
            pieceStyle={profile.preferences.pieceStyle || '2d'}
            showCoords={profile.preferences.showCoords}
            interactive={isPlayerTurnInDrill}
            playerColor={opening.side}
            lastMove={currentLastMove}
            arrows={hintArrow}
            onMove={handleDrillMove}
          />

          {mode === 'study' && (
            <div className="flex items-center justify-center gap-2 bg-[#0d0d12] p-2 rounded-lg border border-white/5">
              <button
                type="button"
                onClick={() => setPly(0)}
                className="p-2 rounded-md chess-btn-secondary cursor-pointer"
                aria-label="Start"
              >
                {isAr ? <SkipForward className="w-4 h-4" /> : <SkipBack className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setPly((p) => Math.max(0, p - 1))}
                className="p-2 rounded-md chess-btn-secondary cursor-pointer"
                aria-label="Prev"
              >
                <PrevIcon className="w-4 h-4" />
              </button>
              <span className="px-3 text-xs font-mono font-bold text-[#a1a1aa] tabular-nums">
                {ply} / {line.ucis.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(line.ucis.length, ply + 1);
                  if (next !== ply) {
                    setPly(next);
                    playMoveSound();
                  }
                }}
                className="p-2 rounded-md chess-btn-secondary cursor-pointer"
                aria-label="Next"
              >
                <NextIcon className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setPly(line.ucis.length)}
                className="p-2 rounded-md chess-btn-secondary cursor-pointer"
                aria-label="End"
              >
                {isAr ? <SkipBack className="w-4 h-4" /> : <SkipForward className="w-4 h-4" />}
              </button>
            </div>
          )}
        </div>

        {/* Plan & Drill Panel */}
        <div className="lg:col-span-3 bg-[#0d0d12] rounded-xl p-4 border border-white/5 space-y-4 order-3">
          <div className="space-y-1">
            <div className="text-xs font-mono font-bold text-[#e4e4e7]">
              {opening.eco} · {isAr ? opening.difficultyAr : opening.difficultyEn}
            </div>
            <h2 className="text-lg font-extrabold text-white">
              {isAr ? opening.nameAr : opening.nameEn}
            </h2>
          </div>

          {/* Mode Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#08080b] rounded-lg">
            <button
              type="button"
              onClick={() => {
                clearTimer();
                setMode('study');
                setShowHint(false);
                setDrillFeedback('idle');
              }}
              className={`py-1.5 rounded-md text-xs font-bold cursor-pointer ${
                mode === 'study' ? 'bg-[#16161c] text-white' : 'text-[#a1a1aa]'
              }`}
            >
              {isAr ? 'دراسة الخط' : 'Study'}
            </button>
            <button
              type="button"
              onClick={startDrill}
              className={`py-1.5 rounded-md text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                mode === 'drill' ? 'bg-[#e4e4e7] text-[#09090b]' : 'text-[#a1a1aa]'
              }`}
            >
              <Play className="w-3 h-3" />
              <span>{isAr ? 'اختبر حفظك' : 'Practice'}</span>
            </button>
          </div>

          <p className="text-xs text-[#d6d3ce] leading-relaxed">
            {isAr ? opening.summaryAr : opening.summaryEn}
          </p>

          <div className="bg-[#1f1e1b] p-3 rounded-lg space-y-1">
            <div className="text-[11px] font-bold text-[#f4f4f5]">
              {isAr ? 'الخطة الاستراتيجية' : 'Strategic Plan'}
            </div>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">
              {isAr ? opening.planAr : opening.planEn}
            </p>
          </div>

          {mode === 'study' ? (
            <div className="flex flex-wrap gap-1.5" dir="ltr">
              {opening.movesSan.map((san, idx) => {
                const moveNo = Math.floor(idx / 2) + 1;
                const isWhite = idx % 2 === 0;
                const active = ply === idx + 1;
                return (
                  <button
                    key={`${san}-${idx}`}
                    type="button"
                    onClick={() => {
                      setPly(idx + 1);
                      playMoveSound();
                    }}
                    className={`px-2 py-1 rounded text-xs font-mono cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#e4e4e7] text-[#09090b] font-bold'
                        : 'bg-[#121218] text-[#e4e4e7] hover:bg-[#16161c]'
                    }`}
                  >
                    {isWhite ? `${moveNo}.` : ''}
                    {san}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {drillFeedback === 'done' && (
                <div className="p-3 rounded-lg bg-[#e4e4e7]/20 text-[#ffffff] text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isAr
                      ? 'ممتاز! أتقنت جميع نقلات الافتتاح!'
                      : 'Awesome! You nailed the entire opening line!'}
                  </span>
                </div>
              )}
              {drillFeedback === 'wrong' && (
                <div className="p-2.5 rounded-lg bg-[#ca3431]/20 text-[#ff9491] text-xs font-bold">
                  {isAr ? 'نقلة مختلفة عن الخط! جرّب التلميح.' : 'Off-book move! Try the hint.'}
                </div>
              )}
              {drillFeedback === 'idle' && (
                <div className="text-xs text-[#a1a1aa]">
                  {isAr
                    ? `نفّذ النقلة رقم ${Math.floor(ply / 2) + 1} لـ${opening.side === 'w' ? 'الأبيض' : 'الأسود'} على الرقعة.`
                    : `Play ${opening.side === 'w' ? 'White' : 'Black'}’s next book move on the board.`}
                </div>
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  disabled={drillFeedback === 'done'}
                  className="flex-1 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-40 cursor-pointer"
                >
                  <Lightbulb className="w-4 h-4 text-[#f4f4f5]" />
                  <span>{isAr ? 'تلميح' : 'Hint'}</span>
                </button>
                <button
                  type="button"
                  onClick={startDrill}
                  className="p-2 rounded-md chess-btn-secondary cursor-pointer"
                  aria-label="Restart drill"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
