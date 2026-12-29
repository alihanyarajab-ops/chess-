import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Zap,
  Trophy,
  FileCode2,
  Play,
  RotateCw,
  UserPlus,
  Trash2,
  Copy,
  Check,
  Download,
  BarChart3,
  SkipForward,
} from 'lucide-react';
import { MATE_IN_ONE_PUZZLES } from '../data/mateInOnePuzzles';
import { Language, UserProfile } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { copyToClipboard } from '../utils/export';
import {
  playGameEndSound,
  playPuzzleErrorSound,
  playPuzzleSuccessSound,
} from '../utils/sound';

const MATE_BLITZ_BEST_KEY = 'arabchess_mate_blitz_best_v1';
const CLUB_TOURNEY_KEY = 'arabchess_club_tourney_v1';

/* ---------- 1. Mate-in-1 Lightning Blitz (60s Sprint) ---------- */
export const MateInOneBlitzTool: React.FC<{
  profile: UserProfile;
  isAr: boolean;
  lang: Language;
}> = ({ profile, isAr, lang }) => {
  const [phase, setPhase] = useState<'idle' | 'playing' | 'done'>('idle');
  const [timeLeft, setTimeLeft] = useState(60);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [pIdx, setPIdx] = useState(0);
  const [feedback, setFeedback] = useState<'ok' | 'err' | null>(null);
  const [best, setBest] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(MATE_BLITZ_BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  });

  const puzzle = MATE_IN_ONE_PUZZLES[pIdx % MATE_IN_ONE_PUZZLES.length];
  const sideToMove = puzzle.fen.split(' ')[1] === 'b' ? 'b' : 'w';

  useEffect(() => {
    if (phase !== 'playing') return;
    if (timeLeft <= 0) {
      setPhase('done');
      playGameEndSound(score > 0);
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((t) => Math.max(0, t - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [phase, timeLeft, score]);

  const startRun = () => {
    setScore(0);
    setCombo(0);
    setTimeLeft(60);
    setFeedback(null);
    setPIdx(Math.floor(Math.random() * MATE_IN_ONE_PUZZLES.length));
    setPhase('playing');
  };

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (phase !== 'playing') return false;
    try {
      const c = new Chess(puzzle.fen);
      const m = c.move({ from, to, promotion: promotion || 'q' });
      if (!m) return false;
      if (c.isCheckmate()) {
        const nextCombo = combo + 1;
        const pts = 10 + Math.min(20, (nextCombo - 1) * 5);
        const nextScore = score + pts;
        setCombo(nextCombo);
        setScore(nextScore);
        setFeedback('ok');
        playPuzzleSuccessSound();
        if (nextScore > best) {
          setBest(nextScore);
          try {
            localStorage.setItem(MATE_BLITZ_BEST_KEY, String(nextScore));
          } catch {
            // ignore
          }
        }
        window.setTimeout(() => {
          setFeedback(null);
          setPIdx((i) => i + 1);
        }, 280);
        return true;
      }
      setCombo(0);
      setFeedback('err');
      playPuzzleErrorSound();
      window.setTimeout(() => setFeedback(null), 400);
      return false;
    } catch {
      return false;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 bg-[#0d0d12] p-3 rounded-xl border border-white/5 relative">
        <ChessBoard
          fen={puzzle.fen}
          theme={profile.preferences.boardTheme}
          flipped={sideToMove === 'b'}
          playerColor={phase === 'playing' ? sideToMove : 'both'}
          interactive={phase === 'playing'}
          showCoords={profile.preferences.showCoords}
          pieceStyle={profile.preferences.pieceStyle}
          lang={lang}
          onMove={handleMove}
        />
        {feedback === 'ok' && (
          <div className="absolute inset-0 bg-[#e4e4e7]/20 rounded-xl pointer-events-none flex items-center justify-center">
            <span className="px-4 py-2 rounded-lg bg-[#e4e4e7] text-[#09090b] font-black text-lg shadow-lg">
              {isAr ? 'كش مات!' : 'MATE!'}
            </span>
          </div>
        )}
        {feedback === 'err' && (
          <div className="absolute inset-0 bg-[#e06356]/20 rounded-xl pointer-events-none" />
        )}
      </div>

      <div className="lg:col-span-6 bg-[#0d0d12] p-5 rounded-xl border border-white/5 space-y-4">
        <div className="flex items-center gap-2">
          <Zap className="w-6 h-6 text-[#f4f4f5]" />
          <h2 className="text-lg font-extrabold text-white">
            {isAr ? 'سباق كش مات في نقلة واحدة (60 ث)' : 'Mate-in-1 Lightning Blitz (60s)'}
          </h2>
        </div>
        <p className="text-xs sm:text-sm text-[#a1a1aa]">
          {isAr
            ? 'اعثر على نقلة كش مات واحدة بأسرع وقت ممكن خلال 60 ثانية لبناء سلسلة نقاط مضاعفة.'
            : 'Spot verified mate-in-1 moves as fast as possible in 60 seconds to build your combo streak.'}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center tabular-nums">
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[10px] font-bold text-[#a1a1aa]">{isAr ? 'الوقت' : 'Time'}</div>
            <div className={`text-2xl font-mono font-black ${timeLeft <= 10 ? 'text-[#e06356]' : 'text-white'}`}>
              {timeLeft}s
            </div>
          </div>
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[10px] font-bold text-[#a1a1aa]">{isAr ? 'النقاط' : 'Score'}</div>
            <div className="text-2xl font-mono font-black text-[#e4e4e7]">{score}</div>
          </div>
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[10px] font-bold text-[#a1a1aa]">{isAr ? 'السلسلة' : 'Combo'}</div>
            <div className="text-2xl font-mono font-black text-[#f4f4f5]">×{combo}</div>
          </div>
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[10px] font-bold text-[#a1a1aa]">{isAr ? 'الأفضل' : 'Best'}</div>
            <div className="text-2xl font-mono font-black text-[#5fa4c7]">{best}</div>
          </div>
        </div>

        {phase === 'playing' && (
          <div className="p-3 rounded-lg bg-[#08080b] border border-white/10 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-extrabold text-white">
                {sideToMove === 'w'
                  ? isAr ? 'الأبيض يلعب — كش مات في 1' : 'White to move — Mate in 1'
                  : isAr ? 'الأسود يلعب — كش مات في 1' : 'Black to move — Mate in 1'}
              </div>
              <div className="text-[11px] text-[#a1a1aa]">
                {isAr ? puzzle.themeAr : puzzle.themeEn}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setCombo(0);
                setPIdx((i) => i + 1);
              }}
              className="px-3 py-1.5 rounded bg-[#121218] hover:bg-[#16161c] text-xs font-bold text-[#a1a1aa] flex items-center gap-1 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>{isAr ? 'تخطي' : 'Skip'}</span>
            </button>
          </div>
        )}

        {phase === 'done' && (
          <div className="p-3 rounded-lg bg-[#e4e4e7]/20 border border-[#e4e4e7] text-sm font-extrabold text-[#ffffff]">
            {isAr
              ? `انتهى الوقت! نتيجتك النهائية: ${score} نقطة.`
              : `Time's up! Final score: ${score} points.`}
          </div>
        )}

        <button
          type="button"
          onClick={startRun}
          className="w-full py-3 rounded-lg chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer"
        >
          {phase === 'idle' ? <Play className="w-4 h-4" /> : <RotateCw className="w-4 h-4" />}
          <span>
            {phase === 'idle'
              ? isAr ? 'ابدأ السباق الآن' : 'Start 60s Blitz'
              : isAr ? 'جولة جديدة' : 'Play Again'}
          </span>
        </button>
      </div>
    </div>
  );
};

/* ---------- 2. Local Club Tournament Pairing & Standings Manager ---------- */
interface ClubMatch {
  id: string;
  round: number;
  white: string;
  black: string;
  result: 'pending' | '1-0' | '0.5-0.5' | '0-1';
}

interface ClubTourneyState {
  title: string;
  players: string[];
  matches: ClubMatch[];
}

function generateRoundRobin(players: string[]): ClubMatch[] {
  const list = [...players];
  if (list.length % 2 === 1) list.push('__BYE__');
  const n = list.length;
  const rounds = n - 1;
  const matches: ClubMatch[] = [];

  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a !== '__BYE__' && b !== '__BYE__') {
        const swap = (r + i) % 2 === 1;
        matches.push({
          id: `r${r + 1}-m${i}`,
          round: r + 1,
          white: swap ? b : a,
          black: swap ? a : b,
          result: 'pending',
        });
      }
    }
    // Rotate all except index 0
    const last = list.pop()!;
    list.splice(1, 0, last);
  }
  return matches;
}

export const ClubTournamentOrganizerTool: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const [state, setState] = useState<ClubTourneyState>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(CLUB_TOURNEY_KEY) || 'null');
      if (raw && Array.isArray(raw.players) && Array.isArray(raw.matches)) return raw;
    } catch {
      // ignore
    }
    return {
      title: isAr ? 'بطولة المقهى الودية' : 'Friendly Club Cup',
      players: isAr ? ['أحمد', 'خالد', 'سارة', 'يوسف'] : ['Ali', 'Omar', 'Sara', 'Zaid'],
      matches: [],
    };
  });
  const [newPlayer, setNewPlayer] = useState('');

  const persist = (next: ClubTourneyState) => {
    setState(next);
    try {
      localStorage.setItem(CLUB_TOURNEY_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const addPlayer = () => {
    const clean = newPlayer.trim().slice(0, 20);
    if (!clean || state.players.includes(clean) || state.players.length >= 16) return;
    persist({ ...state, players: [...state.players, clean] });
    setNewPlayer('');
  };

  const standings = useMemo(() => {
    const table: Record<string, { name: string; pts: number; w: number; d: number; l: number; played: number }> = {};
    for (const p of state.players) {
      table[p] = { name: p, pts: 0, w: 0, d: 0, l: 0, played: 0 };
    }
    for (const m of state.matches) {
      if (m.result === 'pending') continue;
      if (!table[m.white] || !table[m.black]) continue;
      table[m.white].played++;
      table[m.black].played++;
      if (m.result === '1-0') {
        table[m.white].pts += 1;
        table[m.white].w++;
        table[m.black].l++;
      } else if (m.result === '0-1') {
        table[m.black].pts += 1;
        table[m.black].w++;
        table[m.white].l++;
      } else {
        table[m.white].pts += 0.5;
        table[m.black].pts += 0.5;
        table[m.white].d++;
        table[m.black].d++;
      }
    }
    return Object.values(table).sort((a, b) => b.pts - a.pts || b.w - a.w);
  }, [state.players, state.matches]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Setup & Standings */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#f4f4f5]" />
            <h2 className="text-base font-extrabold text-white">
              {isAr ? 'منظم البطولات المحلية (دوري)' : 'Club Tournament Organizer'}
            </h2>
          </div>

          <input
            type="text"
            value={state.title}
            onChange={(e) => persist({ ...state, title: e.target.value.slice(0, 40) })}
            className="w-full px-3 py-2 rounded-lg bg-[#08080b] border border-white/10 text-sm font-bold text-white focus:border-[#e4e4e7] focus:outline-none"
          />

          <div className="flex gap-2">
            <input
              type="text"
              value={newPlayer}
              onChange={(e) => setNewPlayer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') addPlayer();
              }}
              placeholder={isAr ? 'اسم اللاعب الجديد...' : 'Add player name...'}
              className="flex-1 px-3 py-2 rounded-lg bg-[#08080b] border border-white/10 text-xs text-white focus:border-[#e4e4e7] focus:outline-none"
            />
            <button
              type="button"
              onClick={addPlayer}
              className="px-3 py-2 rounded-lg chess-btn-secondary text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{isAr ? 'إضافة' : 'Add'}</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {state.players.map((p) => (
              <span
                key={p}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#121218] text-xs font-bold text-white"
              >
                <span>{p}</span>
                <button
                  type="button"
                  onClick={() => persist({ ...state, players: state.players.filter((x) => x !== p), matches: [] })}
                  className="text-[#71717a] hover:text-[#e06356] cursor-pointer"
                  aria-label={`Remove ${p}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>

          <button
            type="button"
            disabled={state.players.length < 2}
            onClick={() => persist({ ...state, matches: generateRoundRobin(state.players) })}
            className="w-full py-2.5 rounded-lg chess-btn-primary text-xs font-extrabold cursor-pointer disabled:opacity-40"
          >
            {isAr ? 'توليد جدول المباريات تلقائياً' : 'Generate Round-Robin Pairings'}
          </button>
        </div>

        {/* Live Standings */}
        <div className="bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-2.5">
          <h3 className="text-sm font-extrabold text-white">
            {isAr ? 'جدول الترتيب المباشر' : 'Live Standings'}
          </h3>
          <table className="w-full text-xs tabular-nums">
            <thead>
              <tr className="text-[#a1a1aa] border-b border-white/5">
                <th className="py-1.5 text-start">#</th>
                <th className="py-1.5 text-start">{isAr ? 'اللاعب' : 'Player'}</th>
                <th className="py-1.5 text-center">{isAr ? 'لعب' : 'P'}</th>
                <th className="py-1.5 text-center">{isAr ? 'ف/ت/خ' : 'W/D/L'}</th>
                <th className="py-1.5 text-end">{isAr ? 'النقاط' : 'Pts'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {standings.map((row, idx) => (
                <tr key={row.name}>
                  <td className="py-2 font-mono font-bold text-[#f4f4f5]">{idx + 1}</td>
                  <td className="py-2 font-bold text-white">{row.name}</td>
                  <td className="py-2 text-center text-[#a1a1aa]">{row.played}</td>
                  <td className="py-2 text-center text-[#a1a1aa]">
                    {row.w}/{row.d}/{row.l}
                  </td>
                  <td className="py-2 text-end font-mono font-black text-[#e4e4e7]">{row.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right: Pairings */}
      <div className="lg:col-span-7 bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-3">
        <h3 className="text-sm font-extrabold text-white">
          {isAr ? 'المباريات وتسجيل النتائج' : 'Pairings & Results'}
        </h3>
        {state.matches.length === 0 ? (
          <div className="py-10 text-center text-xs text-[#a1a1aa]">
            {isAr
              ? 'أضف أسماء اللاعبين واضغط "توليد جدول المباريات" لبدء البطولة.'
              : 'Add players and click Generate Pairings to kick off your event.'}
          </div>
        ) : (
          <div className="space-y-2 max-h-[520px] overflow-y-auto">
            {state.matches.map((m) => (
              <div
                key={m.id}
                className="p-3 rounded-lg bg-[#121218] border border-white/5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-white min-w-[160px]">
                  <span className="text-[10px] font-mono text-[#a1a1aa] tabular-nums">R{m.round}</span>
                  <span>{m.white}</span>
                  <span className="text-[#71717a]">vs</span>
                  <span>{m.black}</span>
                </div>
                <div className="flex items-center gap-1">
                  {(['1-0', '0.5-0.5', '0-1'] as const).map((res) => {
                    const active = m.result === res;
                    return (
                      <button
                        key={res}
                        type="button"
                        onClick={() =>
                          persist({
                            ...state,
                            matches: state.matches.map((x) => (x.id === m.id ? { ...x, result: res } : x)),
                          })
                        }
                        className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold border cursor-pointer ${
                          active
                            ? 'bg-[#e4e4e7] border-[#e4e4e7] text-[#09090b]'
                            : 'bg-[#0d0d12] border-white/10 text-[#a1a1aa]'
                        }`}
                      >
                        {res === '0.5-0.5' ? '½-½' : res}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

/* ---------- 3. PGN Cleaner & Exporter Studio ---------- */
export const PgnCleanerLabTool: React.FC<{
  isAr: boolean;
  onAnalyzePgn: (pgn: string) => void;
}> = ({ isAr, onAnalyzePgn }) => {
  const [rawPgn, setRawPgn] = useState(
    '1. e4 { [%clk 0:03:00] } e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7'
  );
  const [copied, setCopied] = useState(false);

  const analysis = useMemo(() => {
    try {
      const cleanedInput = rawPgn
        .replace(/\{[^}]*\}/g, ' ')
        .replace(/\([^)]*\)/g, ' ')
        .replace(/\$\d+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const chess = new Chess();
      chess.loadPgn(cleanedInput);
      const hist = chess.history({ verbose: true });
      const captures = hist.filter((m) => Boolean(m.captured)).length;
      const checks = hist.filter((m) => m.san.includes('+') || m.san.includes('#')).length;
      const isMate = chess.isCheckmate();
      const cleanMoves: string[] = [];
      for (let i = 0; i < hist.length; i += 2) {
        const w = hist[i]?.san || '';
        const b = hist[i + 1]?.san || '';
        cleanMoves.push(`${Math.floor(i / 2) + 1}. ${w}${b ? ` ${b}` : ''}`);
      }
      return {
        valid: true,
        cleanPgn: cleanMoves.join(' '),
        plies: hist.length,
        fullMoves: Math.ceil(hist.length / 2),
        captures,
        checks,
        isMate,
      };
    } catch {
      return {
        valid: false,
        cleanPgn: '',
        plies: 0,
        fullMoves: 0,
        captures: 0,
        checks: 0,
        isMate: false,
      };
    }
  }, [rawPgn]);

  const downloadPgn = () => {
    if (!analysis.valid) return;
    const blob = new Blob([analysis.cleanPgn], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'arabchess-clean.pgn';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-3">
        <div className="flex items-center gap-2">
          <FileCode2 className="w-5 h-5 text-[#1baca6]" />
          <h2 className="text-base font-extrabold text-white">
            {isAr ? 'استوديو تنظيف وتصدير PGN' : 'PGN Cleaner & Exporter Studio'}
          </h2>
        </div>
        <textarea
          rows={9}
          dir="ltr"
          value={rawPgn}
          onChange={(e) => setRawPgn(e.target.value)}
          placeholder="Paste raw PGN with comments, clocks, or annotations..."
          className="w-full p-3 rounded-lg bg-[#08080b] border border-white/10 font-mono text-xs text-white focus:border-[#e4e4e7] focus:outline-none resize-none"
        />
      </div>

      <div className="lg:col-span-6 bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center tabular-nums">
          <div className="bg-[#121218] p-2.5 rounded-lg">
            <div className="text-[10px] text-[#a1a1aa]">{isAr ? 'النقلات' : 'Moves'}</div>
            <div className="text-lg font-mono font-extrabold text-white">{analysis.fullMoves}</div>
          </div>
          <div className="bg-[#121218] p-2.5 rounded-lg">
            <div className="text-[10px] text-[#a1a1aa]">{isAr ? 'الأسر' : 'Captures'}</div>
            <div className="text-lg font-mono font-extrabold text-[#f4f4f5]">{analysis.captures}</div>
          </div>
          <div className="bg-[#121218] p-2.5 rounded-lg">
            <div className="text-[10px] text-[#a1a1aa]">{isAr ? 'الكشات' : 'Checks'}</div>
            <div className="text-lg font-mono font-extrabold text-[#e06356]">{analysis.checks}</div>
          </div>
          <div className="bg-[#121218] p-2.5 rounded-lg">
            <div className="text-[10px] text-[#a1a1aa]">{isAr ? 'الحالة' : 'Status'}</div>
            <div className={`text-sm font-extrabold mt-0.5 ${analysis.valid ? 'text-[#e4e4e7]' : 'text-[#e06356]'}`}>
              {analysis.valid ? (analysis.isMate ? (isAr ? 'كش مات' : 'Mate') : isAr ? 'صحيح' : 'Valid') : isAr ? 'خطأ' : 'Invalid'}
            </div>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-[#08080b] border border-white/10 font-mono text-xs text-[#f0efe9] min-h-[96px] break-words" dir="ltr">
          {analysis.valid
            ? analysis.cleanPgn
            : isAr
            ? 'تعذّر قراءة هذا الـ PGN. تأكد من صحة النقلات.'
            : 'Unable to parse PGN. Check move legality.'}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!analysis.valid}
            onClick={async () => {
              const ok = await copyToClipboard(analysis.cleanPgn);
              if (ok) {
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }
            }}
            className="px-3.5 py-2 rounded-lg chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#e4e4e7]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ نظيف' : 'Copy Clean'}</span>
          </button>
          <button
            type="button"
            disabled={!analysis.valid}
            onClick={downloadPgn}
            className="px-3.5 py-2 rounded-lg chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isAr ? 'تحميل .pgn' : 'Download .pgn'}</span>
          </button>
          <button
            type="button"
            disabled={!analysis.valid}
            onClick={() => onAnalyzePgn(analysis.cleanPgn)}
            className="px-3.5 py-2 rounded-lg chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{isAr ? 'تحليل SF19' : 'Analyze SF19'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
