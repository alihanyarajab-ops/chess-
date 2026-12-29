import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Crown,
  Sliders,
  Calculator,
  Timer,
  Eye,
  EyeOff,
  Grid,
  Compass,
  Brain,
  CheckSquare,
  NotebookPen,
  BookA,
  ScrollText,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  RotateCw,
  BarChart3,
  Copy,
  Check,
  Trash2,
  Pin,
  Search,
  Undo2,
  Eraser,
  Plus,
  Zap,
  Trophy,
  FileCode2,
  Sparkles,
  Lock,
} from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';
import { Mega50Vault } from './Mega50Vault';
import {
  ClubTournamentOrganizerTool,
  MateInOneBlitzTool,
  PgnCleanerLabTool,
} from './LegendsExtraTools';
import {
  CHESS_GLOSSARY,
  CHESS_IQ_QUESTIONS,
  DAILY_ROUTINE_ITEMS,
  GOLDEN_RULES,
  IMMORTAL_GAMES,
} from '../data/legendsData';
import { Language, UserProfile } from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { ChessPiece } from './ChessPieces';
import { copyToClipboard } from '../utils/export';
import {
  playGameEndSound,
  playMoveSound,
  playPuzzleErrorSound,
  playPuzzleSuccessSound,
} from '../utils/sound';

export type LegendsToolId =
  | 'mega50'
  | 'museum'
  | 'editor'
  | 'fide'
  | 'clock'
  | 'queens'
  | 'knight'
  | 'iq'
  | 'routine'
  | 'notebook'
  | 'glossary'
  | 'rules'
  | 'blitz-mate'
  | 'organizer'
  | 'pgn-lab';

interface LegendsHubViewProps {
  profile: UserProfile;
  lang: Language;
  initialTool?: LegendsToolId;
  onAnalyzePgn: (pgn: string) => void;
  onUpdateProfile?: (updater: (prev: UserProfile) => UserProfile) => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];
const ROUTINE_KEY = 'arabchess_daily_routine_v1';
const NOTES_KEY = 'arabchess_study_notes_v1';
const KNIGHT_BEST_KEY = 'arabchess_knight_best_v1';

interface StudyNote {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  updatedAt: string;
}

const TOOL_TABS: Array<{
  id: LegendsToolId;
  labelAr: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}> = [
  { id: 'mega50', labelAr: '50 ميزة أسطورية', labelEn: '50 Pro Tools', icon: Sparkles, accent: '#f4f4f5' },
  { id: 'museum', labelAr: 'المتحف الخالد', labelEn: 'Immortal Games', icon: Crown, accent: '#f4f4f5' },
  { id: 'editor', labelAr: 'محرر الرقعة', labelEn: 'Board Editor', icon: Sliders, accent: '#5fa4c7' },
  { id: 'clock', labelAr: 'ساعة البطولة', labelEn: 'IRL Clock', icon: Timer, accent: '#e4e4e7' },
  { id: 'fide', labelAr: 'حاسبة FIDE', labelEn: 'FIDE Calc', icon: Calculator, accent: '#1baca6' },
  { id: 'queens', labelAr: '8 ملكات', labelEn: '8 Queens', icon: Grid, accent: '#e6912c' },
  { id: 'knight', labelAr: 'جولة الحصان', labelEn: "Knight's Tour", icon: Compass, accent: '#ffffff' },
  { id: 'iq', labelAr: 'اختبار IQ', labelEn: 'Chess IQ', icon: Brain, accent: '#ff6ba8' },
  { id: 'routine', labelAr: 'الروتين اليومي', labelEn: 'Daily Routine', icon: CheckSquare, accent: '#e4e4e7' },
  { id: 'notebook', labelAr: 'دفتر الدراسة', labelEn: 'Notebook', icon: NotebookPen, accent: '#5fa4c7' },
  { id: 'glossary', labelAr: 'القاموس', labelEn: 'Glossary', icon: BookA, accent: '#f4f4f5' },
  { id: 'rules', labelAr: 'القواعد الذهبية', labelEn: 'Golden Rules', icon: ScrollText, accent: '#1baca6' },
  { id: 'blitz-mate', labelAr: 'سباق المات', labelEn: 'Mate Blitz', icon: Zap, accent: '#f4f4f5' },
  { id: 'organizer', labelAr: 'منظم البطولات', labelEn: 'Club Organizer', icon: Trophy, accent: '#e4e4e7' },
  { id: 'pgn-lab', labelAr: 'منظف PGN', labelEn: 'PGN Studio', icon: FileCode2, accent: '#5fa4c7' },
];

export const LegendsHubView: React.FC<LegendsHubViewProps> = ({
  profile,
  lang,
  initialTool = 'mega50',
  onAnalyzePgn,
  onUpdateProfile,
}) => {
  const isAr = lang === 'ar';
  const [tool, setTool] = useState<LegendsToolId>(initialTool);
  const { canUseLegends, openUpgrade } = useSubscription();

  useEffect(() => {
    setTool(initialTool);
  }, [initialTool]);

  if (!canUseLegends) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 pb-24">
        <div className="relative overflow-hidden rounded-3xl border border-[#e4e4e7]/35 bg-gradient-to-br from-[#16130b] via-[#0d0d11] to-[#08080a] p-8 sm:p-10 text-center shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-56 w-56 rounded-full bg-[#e4e4e7]/15 blur-3xl" />
          <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[#e4e4e7]/45 bg-[#e4e4e7]/12 text-[#ffffff]">
            <Lock className="h-8 w-8" />
          </div>
          <div className="relative mt-5 inline-flex items-center gap-1.5 rounded-lg border border-[#e4e4e7]/40 bg-[#e4e4e7]/12 px-3 py-1 text-[11px] font-black text-[#ffffff]">
            <Crown className="h-3.5 w-3.5" />
            <span>{isAr ? 'حصري للمشتركين فقط' : 'Subscribers Only'}</span>
          </div>
          <h1 className="relative mt-3 text-2xl sm:text-3xl font-black text-[#f4f4f5]">
            {isAr ? 'قسم الأساطير وخزنة الـ 50 أداة' : 'Legends Hub & 50 Pro Tools Vault'}
          </h1>
          <p className="relative mt-3 text-sm text-[#a6a094] leading-relaxed">
            {isAr
              ? 'هذا القسم يضم المتحف الخالد، محرر FEN، ساعة البطولة، حاسبة FIDE، جولة الحصان، و50 أداة احترافية إضافية — ومتاح للمشتركين المفعّلين عبر الإدارة فقط.'
              : 'This hub includes the Immortal Games Museum, FEN Board Editor, IRL Clock, FIDE Calculator, Knight Tour, and 50 extra pro tools — exclusively for admin-activated subscribers.'}
          </p>
          <div className="relative mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => openUpgrade('legends')}
              className="chess-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-black cursor-pointer"
            >
              <Crown className="h-4 w-4" />
              <span>{isAr ? 'عرض الباقات والمزايا' : 'View Membership Tiers'}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1160px] mx-auto px-3 sm:px-6 py-4 pb-24 lg:pb-10 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center gap-2">
            <Crown className="w-6 h-6 text-[#f4f4f5]" />
            <span>{isAr ? 'مركز الأساطير والأدوات' : 'Legends & Pro Tools Hub'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#a1a1aa] mt-0.5">
            {isAr
              ? 'متحف المباريات الخالدة، محرر FEN، ساعة البطولة، تحديات ذهنية وأدوات احترافية حقيقية.'
              : 'Historic museum, FEN editor, IRL tournament clock, brain puzzles, and study tools.'}
          </p>
        </div>
      </div>

      {/* Horizontal Tool Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {TOOL_TABS.map((t) => {
          const Icon = t.icon;
          const active = tool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-extrabold whitespace-nowrap border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#16161c] text-white border-[#e4e4e7]'
                  : 'bg-[#0d0d12] text-[#a1a1aa] border-white/5 hover:border-white/20 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" {...{ style: { color: active ? '#e4e4e7' : t.accent } }} />
              <span>{isAr ? t.labelAr : t.labelEn}</span>
            </button>
          );
        })}
      </div>

      {/* Active Tool */}
      {tool === 'mega50' && (
        <Mega50Vault
          profile={profile}
          lang={lang}
          onUpdateProfile={onUpdateProfile}
          onAnalyzePgn={onAnalyzePgn}
        />
      )}
      {tool === 'museum' && (
        <ImmortalMuseum profile={profile} isAr={isAr} lang={lang} onAnalyzePgn={onAnalyzePgn} />
      )}
      {tool === 'editor' && (
        <BoardEditorTool profile={profile} isAr={isAr} onAnalyzePgn={onAnalyzePgn} />
      )}
      {tool === 'fide' && <FideCalculatorTool profile={profile} isAr={isAr} />}
      {tool === 'clock' && <IrlClockTool isAr={isAr} />}
      {tool === 'queens' && <EightQueensTool profile={profile} isAr={isAr} />}
      {tool === 'knight' && <KnightTourTool profile={profile} isAr={isAr} />}
      {tool === 'iq' && <ChessIqQuizTool isAr={isAr} />}
      {tool === 'routine' && <DailyRoutineTool isAr={isAr} />}
      {tool === 'notebook' && <StudyNotebookTool isAr={isAr} />}
      {tool === 'glossary' && <GlossaryTool isAr={isAr} />}
      {tool === 'rules' && <GoldenRulesTool isAr={isAr} />}
      {tool === 'blitz-mate' && <MateInOneBlitzTool profile={profile} isAr={isAr} lang={lang} />}
      {tool === 'organizer' && <ClubTournamentOrganizerTool isAr={isAr} />}
      {tool === 'pgn-lab' && <PgnCleanerLabTool isAr={isAr} onAnalyzePgn={onAnalyzePgn} />}
    </div>
  );
};

/* ---------- 1. Immortal Games Museum + Blindfold Toggle ---------- */
const ImmortalMuseum: React.FC<{
  profile: UserProfile;
  isAr: boolean;
  lang: Language;
  onAnalyzePgn: (pgn: string) => void;
}> = ({ profile, isAr, lang, onAnalyzePgn }) => {
  const [gameIdx, setGameIdx] = useState(0);
  const [ply, setPly] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [blindfold, setBlindfold] = useState(false);

  const selected = IMMORTAL_GAMES[gameIdx];

  const replayData = useMemo(() => {
    const start = new Chess();
    const loader = new Chess();
    loader.loadPgn(selected.pgn);
    const hist = loader.history({ verbose: true });
    const fens: string[] = [start.fen()];
    const moves: Array<{ san: string; from: string; to: string }> = [];
    for (const m of hist) {
      start.move(m.san);
      fens.push(start.fen());
      moves.push({ san: m.san, from: m.from, to: m.to });
    }
    return { fens, moves };
  }, [selected]);

  useEffect(() => {
    setPly(0);
    setPlaying(false);
  }, [gameIdx]);

  useEffect(() => {
    if (!playing) return;
    if (ply >= replayData.moves.length) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => {
      setPly((p) => {
        const next = Math.min(replayData.moves.length, p + 1);
        playMoveSound();
        return next;
      });
    }, 850);
    return () => window.clearTimeout(id);
  }, [playing, ply, replayData.moves.length]);

  const currentFen = replayData.fens[ply] || replayData.fens[0];
  const lastMove = ply > 0 ? replayData.moves[ply - 1] : null;
  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 space-y-3">
        <div className="relative bg-[#0d0d12] p-2.5 sm:p-3 rounded-xl border border-white/5">
          <div className={blindfold ? 'opacity-0 pointer-events-none select-none transition-opacity' : 'transition-opacity'}>
            <ChessBoard
              fen={currentFen}
              theme={profile.preferences.boardTheme}
              flipped={flipped}
              interactive={false}
              showCoords={profile.preferences.showCoords}
              lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
              pieceStyle={profile.preferences.pieceStyle}
              lang={lang}
            />
          </div>
          {blindfold && (
            <div className="absolute inset-3 rounded-lg bg-[#08080b] border border-white/10 flex flex-col items-center justify-center text-center p-4 gap-2">
              <EyeOff className="w-8 h-8 text-[#f4f4f5]" />
              <div className="text-sm font-extrabold text-white">
                {isAr ? 'وضع اللعب الأعمى مفعّل' : 'Blindfold Mode Active'}
              </div>
              <div className="text-xs text-[#a1a1aa]">
                {isAr
                  ? `آخر نقلة: ${lastMove ? lastMove.san : 'بداية المباراة'}`
                  : `Last move: ${lastMove ? lastMove.san : 'Starting position'}`}
              </div>
              <button
                type="button"
                onClick={() => setBlindfold(false)}
                className="mt-2 px-3 py-1.5 rounded chess-btn-secondary text-xs font-bold cursor-pointer"
              >
                {isAr ? 'إظهار الرقعة' : 'Peek Board'}
              </button>
            </div>
          )}
        </div>

        {/* Replay Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0d0d12] p-2.5 rounded-xl border border-white/5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setPly(0);
              }}
              className="p-2 rounded bg-[#121218] hover:bg-[#16161c] text-white cursor-pointer"
              aria-label="Start"
            >
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setPly((p) => Math.max(0, p - 1));
              }}
              className="p-2 rounded bg-[#121218] hover:bg-[#16161c] text-white cursor-pointer"
              aria-label="Previous move"
            >
              <PrevIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (ply >= replayData.moves.length) setPly(0);
                setPlaying((v) => !v);
              }}
              className="px-4 py-2 rounded chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{playing ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Auto'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setPly((p) => {
                  const next = Math.min(replayData.moves.length, p + 1);
                  if (next !== p) playMoveSound();
                  return next;
                });
              }}
              className="p-2 rounded bg-[#121218] hover:bg-[#16161c] text-white cursor-pointer"
              aria-label="Next move"
            >
              <NextIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setPly(replayData.moves.length);
              }}
              className="p-2 rounded bg-[#121218] hover:bg-[#16161c] text-white cursor-pointer"
              aria-label="End"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setBlindfold((b) => !b)}
              className={`px-2.5 py-2 rounded text-xs font-bold flex items-center gap-1 cursor-pointer border ${
                blindfold
                  ? 'bg-[#f4f4f5]/20 border-[#f4f4f5] text-[#f4f4f5]'
                  : 'bg-[#121218] border-transparent text-[#a1a1aa]'
              }`}
            >
              {blindfold ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{isAr ? 'أعمى' : 'Blindfold'}</span>
            </button>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="p-2 rounded bg-[#121218] hover:bg-[#16161c] text-[#a1a1aa] cursor-pointer"
              aria-label="Flip board"
            >
              <RotateCw className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Right Column: Game Info + Selector */}
      <div className="lg:col-span-6 space-y-3">
        <div className="bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-lg font-extrabold text-white">
                {isAr ? selected.titleAr : selected.titleEn}
              </div>
              <div className="text-xs text-[#f4f4f5] font-bold tabular-nums">
                {selected.white} vs {selected.black} · {selected.year} ({isAr ? selected.eventAr : selected.eventEn}) · {selected.eco}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onAnalyzePgn(selected.pgn)}
              className="px-3 py-2 rounded-lg chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isAr ? 'تحليل SF19' : 'Analyze SF19'}</span>
            </button>
          </div>
          <p className="text-xs sm:text-sm text-[#d4d4d8] leading-relaxed">
            {isAr ? selected.storyAr : selected.storyEn}
          </p>

          {/* Move list */}
          <div className="max-h-36 overflow-y-auto bg-[#09090d] rounded-lg p-2.5 flex flex-wrap gap-1 tabular-nums" dir="ltr">
            {replayData.moves.map((m, idx) => {
              const active = ply === idx + 1;
              return (
                <button
                  key={`${m.san}-${idx}`}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setPly(idx + 1);
                  }}
                  className={`px-1.5 py-0.5 rounded text-xs font-mono font-bold cursor-pointer ${
                    active
                      ? 'bg-[#e4e4e7] text-[#09090b]'
                      : 'text-[#d4d4d8] hover:bg-white/10'
                  }`}
                >
                  {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}
                  {m.san}
                </button>
              );
            })}
          </div>
        </div>

        {/* Classic Games List */}
        <div className="bg-[#0d0d12] p-3 rounded-xl border border-white/5 space-y-1.5 max-h-[300px] overflow-y-auto">
          {IMMORTAL_GAMES.map((g, idx) => {
            const active = idx === gameIdx;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGameIdx(idx)}
                className={`w-full text-start px-3 py-2.5 rounded-lg border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#16161c] border-[#f4f4f5]/70 text-white'
                    : 'bg-[#121218] border-transparent text-[#a1a1aa] hover:border-white/15'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-extrabold truncate">{isAr ? g.titleAr : g.titleEn}</div>
                  <div className="text-[11px] text-[#a1a1aa] truncate">
                    {g.white} vs {g.black} · {g.year}
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-[#f4f4f5] shrink-0 tabular-nums">
                  {g.result}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ---------- 2. Board Position Editor / FEN Builder ---------- */
const BoardEditorTool: React.FC<{
  profile: UserProfile;
  isAr: boolean;
  onAnalyzePgn: (pgn: string) => void;
}> = ({ profile, isAr, onAnalyzePgn }) => {
  const [boardMap, setBoardMap] = useState<Record<string, { color: 'w' | 'b'; type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' }>>(() => {
    const start = new Chess();
    const map: Record<string, { color: 'w' | 'b'; type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' }> = {};
    const b = start.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p) map[`${FILES[c]}${RANKS[r]}`] = { color: p.color, type: p.type };
      }
    }
    return map;
  });
  const [brush, setBrush] = useState<{ color: 'w' | 'b'; type: 'p' | 'n' | 'b' | 'r' | 'q' | 'k' } | 'erase'>({
    color: 'w',
    type: 'q',
  });
  const [sideToMove, setSideToMove] = useState<'w' | 'b'>('w');
  const [copied, setCopied] = useState(false);

  const fen = useMemo(() => {
    const rows: string[] = [];
    for (const rank of RANKS) {
      let empty = 0;
      let rowStr = '';
      for (const file of FILES) {
        const p = boardMap[`${file}${rank}`];
        if (!p) {
          empty++;
        } else {
          if (empty > 0) {
            rowStr += String(empty);
            empty = 0;
          }
          rowStr += p.color === 'w' ? p.type.toUpperCase() : p.type;
        }
      }
      if (empty > 0) rowStr += String(empty);
      rows.push(rowStr);
    }
    return `${rows.join('/')} ${sideToMove} - - 0 1`;
  }, [boardMap, sideToMove]);

  const loadStart = () => {
    const c = new Chess();
    const next: typeof boardMap = {};
    const b = c.board();
    for (let r = 0; r < 8; r++) {
      for (let col = 0; col < 8; col++) {
        const p = b[r][col];
        if (p) next[`${FILES[col]}${RANKS[r]}`] = { color: p.color, type: p.type };
      }
    }
    setBoardMap(next);
    setSideToMove('w');
  };

  const loadEndgamePreset = () => {
    setBoardMap({
      e1: { color: 'w', type: 'k' },
      e2: { color: 'w', type: 'p' },
      e8: { color: 'b', type: 'k' },
    });
    setSideToMove('w');
  };

  const handleSqClick = (sq: string) => {
    setBoardMap((prev) => {
      const next = { ...prev };
      if (brush === 'erase') {
        delete next[sq];
      } else {
        next[sq] = brush;
      }
      return next;
    });
  };

  const handleCopy = async () => {
    const ok = await copyToClipboard(fen);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 bg-[#0d0d12] p-3 rounded-xl border border-white/5">
        <div
          dir="ltr"
          className={`aspect-square w-full grid grid-cols-8 grid-rows-8 rounded overflow-hidden chess-board-${profile.preferences.boardTheme}`}
        >
          {RANKS.map((rank, rIdx) =>
            FILES.map((file, fIdx) => {
              const sq = `${file}${rank}`;
              const isLight = (fIdx + rIdx) % 2 === 0;
              const p = boardMap[sq];
              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSqClick(sq)}
                  style={{ backgroundColor: isLight ? 'var(--sq-light)' : 'var(--sq-dark)' }}
                  className="relative flex items-center justify-center p-0 m-0 cursor-pointer hover:brightness-105"
                >
                  {fIdx === 0 && (
                    <span
                      className="absolute top-[2px] left-[3px] text-[9px] font-bold"
                      style={{ color: isLight ? 'var(--sq-dark)' : 'var(--sq-light)' }}
                    >
                      {rank}
                    </span>
                  )}
                  {rIdx === 7 && (
                    <span
                      className="absolute bottom-[2px] right-[3px] text-[9px] font-bold"
                      style={{ color: isLight ? 'var(--sq-dark)' : 'var(--sq-light)' }}
                    >
                      {file}
                    </span>
                  )}
                  {p && (
                    <div className="w-[84%] h-[84%] pointer-events-none">
                      <ChessPiece color={p.color} type={p.type} />
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="lg:col-span-6 space-y-3">
        <div className="bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-3">
          <div className="text-sm font-extrabold text-white">
            {isAr ? 'اختر القطعة ثم اضغط على أي مربع' : 'Pick a piece and click any square'}
          </div>

          {(['w', 'b'] as const).map((color) => (
            <div key={color} className="grid grid-cols-6 gap-2">
              {(['k', 'q', 'r', 'b', 'n', 'p'] as const).map((type) => {
                const active = brush !== 'erase' && brush.color === color && brush.type === type;
                return (
                  <button
                    key={`${color}${type}`}
                    type="button"
                    onClick={() => setBrush({ color, type })}
                    className={`aspect-square rounded-lg p-1.5 border cursor-pointer flex items-center justify-center ${
                      active
                        ? 'bg-[#e4e4e7]/25 border-[#e4e4e7]'
                        : 'bg-[#121218] border-white/5 hover:border-white/25'
                    }`}
                  >
                    <ChessPiece color={color} type={type} />
                  </button>
                );
              })}
            </div>
          ))}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBrush('erase')}
              className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 border cursor-pointer ${
                brush === 'erase'
                  ? 'bg-[#e06356]/25 border-[#e06356] text-white'
                  : 'bg-[#121218] border-transparent text-[#a1a1aa]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{isAr ? 'ممحاة' : 'Erase'}</span>
            </button>
            <button
              type="button"
              onClick={() => setSideToMove((s) => (s === 'w' ? 'b' : 'w'))}
              className="px-3 py-2 rounded-lg bg-[#121218] text-xs font-bold text-white cursor-pointer"
            >
              {isAr
                ? `الدور: ${sideToMove === 'w' ? 'الأبيض' : 'الأسود'}`
                : `Turn: ${sideToMove === 'w' ? 'White' : 'Black'}`}
            </button>
            <button
              type="button"
              onClick={loadStart}
              className="px-3 py-2 rounded-lg bg-[#121218] text-xs font-bold text-[#a1a1aa] hover:text-white cursor-pointer"
            >
              {isAr ? 'الوضع الابتدائي' : 'Start Pos'}
            </button>
            <button
              type="button"
              onClick={loadEndgamePreset}
              className="px-3 py-2 rounded-lg bg-[#121218] text-xs font-bold text-[#a1a1aa] hover:text-white cursor-pointer"
            >
              {isAr ? 'نهاية K+P' : 'K+P Endgame'}
            </button>
            <button
              type="button"
              onClick={() => setBoardMap({})}
              className="px-3 py-2 rounded-lg bg-[#121218] text-xs font-bold text-[#e06356] cursor-pointer"
            >
              {isAr ? 'إفراغ الرقعة' : 'Clear Board'}
            </button>
          </div>
        </div>

        <div className="bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-2.5">
          <div className="text-xs font-bold text-[#a1a1aa]">FEN</div>
          <div className="font-mono text-xs bg-[#08080b] p-2.5 rounded border border-white/10 text-[#f0efe9] break-all" dir="ltr">
            {fen}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2 rounded-lg chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#e4e4e7]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ FEN' : 'Copy FEN'}</span>
            </button>
            <button
              type="button"
              onClick={() => onAnalyzePgn(`[SetUp "1"]\n[FEN "${fen}"]\n\n*`)}
              className="px-3.5 py-2 rounded-lg chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>{isAr ? 'إرسال للتحليل' : 'Open in Analysis'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- 3. FIDE Elo Calculator ---------- */
const FideCalculatorTool: React.FC<{ profile: UserProfile; isAr: boolean }> = ({ profile, isAr }) => {
  const [myElo, setMyElo] = useState(profile.ratings.rapid);
  const [oppElo, setOppElo] = useState(profile.ratings.rapid + 120);
  const [kFactor, setKFactor] = useState<10 | 20 | 40>(20);

  const expected = 1 / (1 + Math.pow(10, (oppElo - myElo) / 400));
  const winDelta = Math.round(kFactor * (1 - expected));
  const drawDelta = Math.round(kFactor * (0.5 - expected));
  const lossDelta = Math.round(kFactor * (0 - expected));

  return (
    <div className="bg-[#0d0d12] p-5 rounded-xl border border-white/5 max-w-2xl space-y-5">
      <div className="space-y-1">
        <h2 className="text-lg font-extrabold text-white">
          {isAr ? 'حاسبة تصنيف FIDE الرسمية' : 'Official FIDE Elo Calculator'}
        </h2>
        <p className="text-xs text-[#a1a1aa]">
          {isAr
            ? 'احسب نسبة الفوز المتوقعة ومقدار التغير في تصنيفك بعد أي مباراة.'
            : 'Compute expected score and exact Elo delta for win, draw, or loss.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
        <label className="space-y-1.5">
          <span className="text-xs font-bold text-[#a1a1aa]">{isAr ? 'تصنيفك' : 'Your Rating'}</span>
          <input
            type="number"
            min={100}
            max={3500}
            value={myElo}
            onChange={(e) => setMyElo(Number(e.target.value) || 100)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#08080b] border border-white/10 text-white font-mono font-bold focus:border-[#e4e4e7] focus:outline-none"
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-xs font-bold text-[#a1a1aa]">{isAr ? 'تصنيف الخصم' : 'Opponent Rating'}</span>
          <input
            type="number"
            min={100}
            max={3500}
            value={oppElo}
            onChange={(e) => setOppElo(Number(e.target.value) || 100)}
            className="w-full px-3 py-2.5 rounded-lg bg-[#08080b] border border-white/10 text-white font-mono font-bold focus:border-[#e4e4e7] focus:outline-none"
          />
        </label>
        <div className="space-y-1.5">
          <span className="text-xs font-bold text-[#a1a1aa]">{isAr ? 'معامل K' : 'K-Factor'}</span>
          <div className="grid grid-cols-3 gap-1.5">
            {([10, 20, 40] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKFactor(k)}
                className={`py-2.5 rounded-lg text-xs font-mono font-extrabold border cursor-pointer ${
                  kFactor === k
                    ? 'bg-[#e4e4e7]/25 border-[#e4e4e7] text-white'
                    : 'bg-[#08080b] border-white/10 text-[#a1a1aa]'
                }`}
              >
                {k}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center tabular-nums">
        <div className="bg-[#121218] p-3.5 rounded-lg border border-white/5">
          <div className="text-[11px] font-bold text-[#a1a1aa]">{isAr ? 'التوقع' : 'Expected'}</div>
          <div className="text-2xl font-mono font-extrabold text-[#5fa4c7] mt-1">
            {(expected * 100).toFixed(1)}%
          </div>
        </div>
        <div className="bg-[#121218] p-3.5 rounded-lg border border-[#e4e4e7]/30">
          <div className="text-[11px] font-bold text-[#a1a1aa]">{isAr ? 'عند الفوز' : 'If Win'}</div>
          <div className="text-2xl font-mono font-extrabold text-[#e4e4e7] mt-1">
            {winDelta >= 0 ? `+${winDelta}` : winDelta}
          </div>
        </div>
        <div className="bg-[#121218] p-3.5 rounded-lg border border-[#f4f4f5]/30">
          <div className="text-[11px] font-bold text-[#a1a1aa]">{isAr ? 'عند التعادل' : 'If Draw'}</div>
          <div className="text-2xl font-mono font-extrabold text-[#f4f4f5] mt-1">
            {drawDelta >= 0 ? `+${drawDelta}` : drawDelta}
          </div>
        </div>
        <div className="bg-[#121218] p-3.5 rounded-lg border border-[#e06356]/30">
          <div className="text-[11px] font-bold text-[#a1a1aa]">{isAr ? 'عند الخسارة' : 'If Loss'}</div>
          <div className="text-2xl font-mono font-extrabold text-[#e06356] mt-1">
            {lossDelta >= 0 ? `+${lossDelta}` : lossDelta}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------- 4. IRL Tournament Chess Clock + 6. Move Time-Management Meter ---------- */
const CLOCK_PRESETS = [
  { id: '1+0', init: 60, inc: 0 },
  { id: '3+0', init: 180, inc: 0 },
  { id: '3+2', init: 180, inc: 2 },
  { id: '5+3', init: 300, inc: 3 },
  { id: '10+0', init: 600, inc: 0 },
  { id: '15+10', init: 900, inc: 10 },
  { id: '30+0', init: 1800, inc: 0 },
];

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

const IrlClockTool: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const [preset, setPreset] = useState(CLOCK_PRESETS[2]);
  const [topTime, setTopTime] = useState(preset.init);
  const [botTime, setBotTime] = useState(preset.init);
  const [active, setActive] = useState<'top' | 'bot' | null>(null);
  const [paused, setPaused] = useState(false);
  const [movesTop, setMovesTop] = useState(0);
  const [movesBot, setMovesBot] = useState(0);
  const [spentTop, setSpentTop] = useState(0);
  const [spentBot, setSpentBot] = useState(0);
  const turnStartRef = useRef<number>(Date.now());

  useEffect(() => {
    if (!active || paused || topTime <= 0 || botTime <= 0) return;
    const id = window.setInterval(() => {
      if (active === 'top') {
        setTopTime((t) => {
          const next = Math.max(0, t - 0.1);
          if (next === 0) playGameEndSound(false);
          return next;
        });
      } else {
        setBotTime((t) => {
          const next = Math.max(0, t - 0.1);
          if (next === 0) playGameEndSound(false);
          return next;
        });
      }
    }, 100);
    return () => window.clearInterval(id);
  }, [active, paused, topTime, botTime]);

  const applyPreset = (p: (typeof CLOCK_PRESETS)[number]) => {
    setPreset(p);
    setTopTime(p.init);
    setBotTime(p.init);
    setActive(null);
    setPaused(false);
    setMovesTop(0);
    setMovesBot(0);
    setSpentTop(0);
    setSpentBot(0);
  };

  const tapSide = (side: 'top' | 'bot') => {
    if (topTime <= 0 || botTime <= 0) return;
    const now = Date.now();
    if (!active) {
      setActive(side === 'top' ? 'bot' : 'top');
      setPaused(false);
      turnStartRef.current = now;
      playMoveSound();
      return;
    }
    if (paused || active !== side) return;
    const elapsed = (now - turnStartRef.current) / 1000;
    turnStartRef.current = now;
    playMoveSound();
    if (side === 'top') {
      setTopTime((t) => t + preset.inc);
      setMovesTop((m) => m + 1);
      setSpentTop((s) => s + elapsed);
      setActive('bot');
    } else {
      setBotTime((t) => t + preset.inc);
      setMovesBot((m) => m + 1);
      setSpentBot((s) => s + elapsed);
      setActive('top');
    }
  };

  const avgTop = movesTop ? (spentTop / movesTop).toFixed(1) : '0.0';
  const avgBot = movesBot ? (spentBot / movesBot).toFixed(1) : '0.0';

  return (
    <div className="max-w-xl mx-auto space-y-3">
      <div className="flex flex-wrap gap-1.5 justify-center">
        {CLOCK_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono font-extrabold border cursor-pointer ${
              preset.id === p.id
                ? 'bg-[#e4e4e7]/25 border-[#e4e4e7] text-white'
                : 'bg-[#0d0d12] border-white/10 text-[#a1a1aa]'
            }`}
          >
            {p.id}
          </button>
        ))}
      </div>

      {/* Top Player Clock (rotated for opposite player on table) */}
      <button
        type="button"
        onClick={() => tapSide('top')}
        className={`w-full h-44 rounded-2xl border-2 flex flex-col items-center justify-center transition-colors cursor-pointer rotate-180 ${
          topTime <= 0
            ? 'bg-[#ca3431]/30 border-[#e06356]'
            : active === 'top' && !paused
            ? 'bg-[#e4e4e7] border-[#ffffff] text-[#09090b]'
            : 'bg-[#0d0d12] border-white/10 text-[#d4d4d8]'
        }`}
      >
        <div className="text-6xl font-mono font-black tabular-nums">{fmtClock(topTime)}</div>
        <div className="text-xs font-bold opacity-85 mt-2 tabular-nums">
          {isAr ? `اللاعب 2 · ${movesTop} نقلة · معدل ${avgTop} ث` : `P2 · ${movesTop} moves · avg ${avgTop}s`}
        </div>
      </button>

      {/* Center Control Strip */}
      <div className="flex items-center justify-center gap-3 py-1">
        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          disabled={!active}
          className="px-4 py-2 rounded-lg chess-btn-secondary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
        >
          {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          <span>{paused ? (isAr ? 'استئناف' : 'Resume') : isAr ? 'إيقاف مؤقت' : 'Pause'}</span>
        </button>
        <button
          type="button"
          onClick={() => applyPreset(preset)}
          className="px-4 py-2 rounded-lg chess-btn-secondary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCw className="w-4 h-4" />
          <span>{isAr ? 'إعادة' : 'Reset'}</span>
        </button>
      </div>

      {/* Bottom Player Clock */}
      <button
        type="button"
        onClick={() => tapSide('bot')}
        className={`w-full h-44 rounded-2xl border-2 flex flex-col items-center justify-center transition-colors cursor-pointer ${
          botTime <= 0
            ? 'bg-[#ca3431]/30 border-[#e06356]'
            : active === 'bot' && !paused
            ? 'bg-[#e4e4e7] border-[#ffffff] text-[#09090b]'
            : 'bg-[#0d0d12] border-white/10 text-[#d4d4d8]'
        }`}
      >
        <div className="text-6xl font-mono font-black tabular-nums">{fmtClock(botTime)}</div>
        <div className="text-xs font-bold opacity-85 mt-2 tabular-nums">
          {isAr ? `اللاعب 1 · ${movesBot} نقلة · معدل ${avgBot} ث` : `P1 · ${movesBot} moves · avg ${avgBot}s`}
        </div>
      </button>
    </div>
  );
};

/* ---------- 7. Eight Queens Puzzle ---------- */
const EightQueensTool: React.FC<{ profile: UserProfile; isAr: boolean }> = ({ profile, isAr }) => {
  const [queens, setQueens] = useState<string[]>([]);

  const conflicts = useMemo(() => {
    const bad = new Set<string>();
    for (let i = 0; i < queens.length; i++) {
      for (let j = i + 1; j < queens.length; j++) {
        const a = queens[i];
        const b = queens[j];
        const af = a.charCodeAt(0);
        const ar = Number(a[1]);
        const bf = b.charCodeAt(0);
        const br = Number(b[1]);
        if (af === bf || ar === br || Math.abs(af - bf) === Math.abs(ar - br)) {
          bad.add(a);
          bad.add(b);
        }
      }
    }
    return bad;
  }, [queens]);

  const won = queens.length === 8 && conflicts.size === 0;

  const toggleSq = (sq: string) => {
    setQueens((prev) => {
      if (prev.includes(sq)) return prev.filter((x) => x !== sq);
      if (prev.length >= 8) return prev;
      playMoveSound();
      const next = [...prev, sq];
      return next;
    });
  };

  useEffect(() => {
    if (won) playPuzzleSuccessSound();
  }, [won]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 bg-[#0d0d12] p-3 rounded-xl border border-white/5">
        <div
          dir="ltr"
          className={`aspect-square w-full grid grid-cols-8 grid-rows-8 rounded overflow-hidden chess-board-${profile.preferences.boardTheme}`}
        >
          {RANKS.map((rank, rIdx) =>
            FILES.map((file, fIdx) => {
              const sq = `${file}${rank}`;
              const isLight = (fIdx + rIdx) % 2 === 0;
              const hasQ = queens.includes(sq);
              const inConflict = conflicts.has(sq);
              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => toggleSq(sq)}
                  style={{ backgroundColor: isLight ? 'var(--sq-light)' : 'var(--sq-dark)' }}
                  className="relative flex items-center justify-center cursor-pointer hover:brightness-105"
                >
                  {inConflict && <span className="absolute inset-0 bg-[#ef3838]/65 pointer-events-none" />}
                  {hasQ && (
                    <div className="relative z-10 w-[84%] h-[84%] pointer-events-none">
                      <ChessPiece color="w" type="q" />
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="lg:col-span-6 bg-[#0d0d12] p-5 rounded-xl border border-white/5 space-y-4">
        <h2 className="text-lg font-extrabold text-white">
          {isAr ? 'تحدي الثماني ملكات' : 'Eight Queens Puzzle'}
        </h2>
        <p className="text-xs sm:text-sm text-[#a1a1aa]">
          {isAr
            ? 'ضع 8 ملكات على الرقعة بحيث لا تهاجم أي ملكة ملكةً أخرى أفقياً أو عمودياً أو قطرياً.'
            : 'Place 8 queens on the board so none attack each other along any row, column, or diagonal.'}
        </p>

        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[11px] text-[#a1a1aa] font-bold">{isAr ? 'الملكات الموضوعة' : 'Placed'}</div>
            <div className="text-2xl font-mono font-extrabold text-white">{queens.length} / 8</div>
          </div>
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[11px] text-[#a1a1aa] font-bold">{isAr ? 'التعارضات' : 'Conflicts'}</div>
            <div className={`text-2xl font-mono font-extrabold ${conflicts.size > 0 ? 'text-[#e06356]' : 'text-[#e4e4e7]'}`}>
              {conflicts.size}
            </div>
          </div>
        </div>

        {won && (
          <div className="p-3 rounded-lg bg-[#e4e4e7]/20 border border-[#e4e4e7] text-[#ffffff] text-sm font-extrabold">
            {isAr ? 'أسطوري! حللت لغز الثماني ملكات بدون أي تعارض.' : 'Brilliant! You solved the Eight Queens puzzle cleanly.'}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setQueens((q) => q.slice(0, -1))}
            disabled={queens.length === 0}
            className="px-4 py-2.5 rounded-lg chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Undo2 className="w-4 h-4" />
            <span>{isAr ? 'تراجع' : 'Undo'}</span>
          </button>
          <button
            type="button"
            onClick={() => setQueens([])}
            className="px-4 py-2.5 rounded-lg chess-btn-secondary text-xs font-bold text-[#e06356] cursor-pointer"
          >
            {isAr ? 'إعادة تعيين' : 'Clear'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------- 8. Knight's Tour Challenge ---------- */
const KnightTourTool: React.FC<{ profile: UserProfile; isAr: boolean }> = ({ profile, isAr }) => {
  const [path, setPath] = useState<string[]>([]);
  const [best, setBest] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(KNIGHT_BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  });

  const current = path[path.length - 1] || null;
  const visitedSet = useMemo(() => new Set(path), [path]);

  const legalTargets = useMemo(() => {
    if (!current) return null;
    const f = current.charCodeAt(0) - 97;
    const r = Number(current[1]) - 1;
    const deltas = [
      [1, 2], [2, 1], [2, -1], [1, -2],
      [-1, -2], [-2, -1], [-2, 1], [-1, 2],
    ];
    const s = new Set<string>();
    for (const [df, dr] of deltas) {
      const nf = f + df;
      const nr = r + dr;
      if (nf >= 0 && nf < 8 && nr >= 0 && nr < 8) {
        const sq = `${FILES[nf]}${nr + 1}`;
        if (!visitedSet.has(sq)) s.add(sq);
      }
    }
    return s;
  }, [current, visitedSet]);

  const clickSquare = (sq: string) => {
    if (visitedSet.has(sq)) return;
    if (legalTargets && !legalTargets.has(sq)) {
      playPuzzleErrorSound();
      return;
    }
    playMoveSound();
    const next = [...path, sq];
    setPath(next);
    if (next.length > best) {
      setBest(next.length);
      try {
        localStorage.setItem(KNIGHT_BEST_KEY, String(next.length));
      } catch {
        // ignore storage errors
      }
    }
    if (next.length === 64) playPuzzleSuccessSound();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-6 bg-[#0d0d12] p-3 rounded-xl border border-white/5">
        <div
          dir="ltr"
          className={`aspect-square w-full grid grid-cols-8 grid-rows-8 rounded overflow-hidden chess-board-${profile.preferences.boardTheme}`}
        >
          {RANKS.map((rank, rIdx) =>
            FILES.map((file, fIdx) => {
              const sq = `${file}${rank}`;
              const isLight = (fIdx + rIdx) % 2 === 0;
              const orderIdx = path.indexOf(sq);
              const isCurr = sq === current;
              const isLegal = Boolean(legalTargets?.has(sq));
              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => clickSquare(sq)}
                  style={{ backgroundColor: isLight ? 'var(--sq-light)' : 'var(--sq-dark)' }}
                  className="relative flex items-center justify-center cursor-pointer hover:brightness-105"
                >
                  {orderIdx >= 0 && !isCurr && (
                    <span className="absolute inset-0 bg-[#e4e4e7]/55 flex items-center justify-center font-mono text-xs font-black text-white">
                      {orderIdx + 1}
                    </span>
                  )}
                  {isLegal && (
                    <span className="w-[34%] h-[34%] rounded-full bg-black/30 border-2 border-white/70 pointer-events-none" />
                  )}
                  {isCurr && (
                    <div className="relative z-10 w-[84%] h-[84%] pointer-events-none">
                      <ChessPiece color="w" type="n" />
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>

      <div className="lg:col-span-6 bg-[#0d0d12] p-5 rounded-xl border border-white/5 space-y-4">
        <h2 className="text-lg font-extrabold text-white">
          {isAr ? 'تحدي جولة الحصان (64 مربعاً)' : "Knight's Tour Challenge"}
        </h2>
        <p className="text-xs sm:text-sm text-[#a1a1aa]">
          {isAr
            ? 'اختر أي مربع لتبدأ، ثم حرّك الحصان لزيارة كل مربعات الرقعة الـ 64 بدون تكرار أي مربع!'
            : 'Pick any start square and guide the knight across all 64 squares without visiting one twice.'}
        </p>

        <div className="grid grid-cols-2 gap-3 tabular-nums">
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[11px] text-[#a1a1aa] font-bold">{isAr ? 'التقدم الحالي' : 'Progress'}</div>
            <div className="text-2xl font-mono font-extrabold text-[#e4e4e7]">{path.length} / 64</div>
          </div>
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[11px] text-[#a1a1aa] font-bold">{isAr ? 'أفضل رقم شخصي' : 'Personal Best'}</div>
            <div className="text-2xl font-mono font-extrabold text-[#f4f4f5]">{best} / 64</div>
          </div>
        </div>

        {path.length === 64 && (
          <div className="p-3 rounded-lg bg-[#e4e4e7]/20 border border-[#e4e4e7] text-[#ffffff] text-sm font-extrabold">
            {isAr ? 'إنجاز خارق! أكملت جولة الحصان الكاملة 64/64!' : 'Legendary! You completed the full 64/64 Knight’s Tour!'}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setPath((p) => p.slice(0, -1))}
            disabled={path.length === 0}
            className="px-4 py-2.5 rounded-lg chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Undo2 className="w-4 h-4" />
            <span>{isAr ? 'تراجع' : 'Undo'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPath([])}
            className="px-4 py-2.5 rounded-lg chess-btn-secondary text-xs font-bold text-[#e06356] cursor-pointer"
          >
            {isAr ? 'بدء جديد' : 'Restart'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ---------- 9. Chess IQ Placement Quiz ---------- */
const ChessIqQuizTool: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [totalSec, setTotalSec] = useState(0);
  const qStartRef = useRef(Date.now());

  const q = CHESS_IQ_QUESTIONS[idx];

  const choose = (optIdx: number) => {
    if (picked !== null) return;
    const elapsed = (Date.now() - qStartRef.current) / 1000;
    setTotalSec((s) => s + elapsed);
    setPicked(optIdx);
    if (optIdx === q.answerIdx) {
      setScore((s) => s + 1);
      playPuzzleSuccessSound();
    } else {
      playPuzzleErrorSound();
    }
  };

  const next = () => {
    if (idx + 1 >= CHESS_IQ_QUESTIONS.length) {
      setFinished(true);
      return;
    }
    setIdx((i) => i + 1);
    setPicked(null);
    qStartRef.current = Date.now();
  };

  const restart = () => {
    setIdx(0);
    setPicked(null);
    setScore(0);
    setFinished(false);
    setTotalSec(0);
    qStartRef.current = Date.now();
  };

  if (finished) {
    const avg = (totalSec / CHESS_IQ_QUESTIONS.length).toFixed(1);
    const tierAr =
      score >= 9 ? 'أستاذ أسطوري' : score >= 7 ? 'لاعب نادي متقدم' : score >= 5 ? 'متوسط واعد' : 'مبتدئ طموح';
    const tierEn =
      score >= 9 ? 'Legendary Mind' : score >= 7 ? 'Club Expert' : score >= 5 ? 'Rising Player' : 'Aspiring Beginner';
    const estElo = 800 + score * 140;

    return (
      <div className="bg-[#0d0d12] p-6 rounded-xl border border-white/10 max-w-xl mx-auto text-center space-y-4">
        <Brain className="w-12 h-12 text-[#ff6ba8] mx-auto" />
        <h2 className="text-2xl font-extrabold text-white">{isAr ? tierAr : tierEn}</h2>
        <div className="grid grid-cols-3 gap-2 tabular-nums">
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'النتيجة' : 'Score'}</div>
            <div className="text-xl font-mono font-extrabold text-[#e4e4e7]">{score}/{CHESS_IQ_QUESTIONS.length}</div>
          </div>
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'مستوى تقديري' : 'Est. Elo'}</div>
            <div className="text-xl font-mono font-extrabold text-[#f4f4f5]">{estElo}</div>
          </div>
          <div className="bg-[#121218] p-3 rounded-lg">
            <div className="text-[11px] text-[#a1a1aa]">{isAr ? 'متوسط الزمن' : 'Avg Time'}</div>
            <div className="text-xl font-mono font-extrabold text-[#5fa4c7]">{avg}s</div>
          </div>
        </div>
        <button
          type="button"
          onClick={restart}
          className="px-5 py-2.5 rounded-lg chess-btn-primary text-sm font-extrabold cursor-pointer"
        >
          {isAr ? 'إعادة الاختبار' : 'Retake Quiz'}
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#0d0d12] p-5 rounded-xl border border-white/5 max-w-2xl space-y-4">
      <div className="flex items-center justify-between text-xs font-bold text-[#a1a1aa] tabular-nums">
        <span>
          {isAr
            ? `السؤال ${idx + 1} من ${CHESS_IQ_QUESTIONS.length}`
            : `Question ${idx + 1} of ${CHESS_IQ_QUESTIONS.length}`}
        </span>
        <span>{isAr ? `النقاط: ${score}` : `Score: ${score}`}</span>
      </div>
      <div className="w-full h-1.5 bg-[#16161c] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#ff6ba8] transition-all"
          style={{ width: `${((idx + 1) / CHESS_IQ_QUESTIONS.length) * 100}%` }}
        />
      </div>

      <h2 className="text-lg font-extrabold text-white">{isAr ? q.questionAr : q.questionEn}</h2>

      <div className="space-y-2">
        {(isAr ? q.optionsAr : q.optionsEn).map((opt, optIdx) => {
          const isCorrect = optIdx === q.answerIdx;
          const isPicked = picked === optIdx;
          let cls = 'bg-[#121218] border-white/10 text-white hover:border-white/30';
          if (picked !== null) {
            if (isCorrect) cls = 'bg-[#e4e4e7]/25 border-[#e4e4e7] text-white';
            else if (isPicked) cls = 'bg-[#e06356]/25 border-[#e06356] text-white';
            else cls = 'bg-[#09090d] border-white/5 text-[#71717a]';
          }
          return (
            <button
              key={opt}
              type="button"
              onClick={() => choose(optIdx)}
              className={`w-full text-start px-4 py-3 rounded-lg border text-sm font-bold transition-colors cursor-pointer ${cls}`}
            >
              {opt}
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className="p-3.5 rounded-lg bg-[#08080b] border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-[#d4d4d8] flex-1 min-w-[200px]">
            {isAr ? q.explainAr : q.explainEn}
          </p>
          <button
            type="button"
            onClick={next}
            className="px-4 py-2 rounded-lg chess-btn-primary text-xs font-extrabold cursor-pointer shrink-0"
          >
            {idx + 1 >= CHESS_IQ_QUESTIONS.length
              ? isAr ? 'عرض النتيجة' : 'See Result'
              : isAr ? 'السؤال التالي' : 'Next'}
          </button>
        </div>
      )}
    </div>
  );
};

/* ---------- 10. Daily Training Routine Checklist ---------- */
const DailyRoutineTool: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const todayKey = new Date().toISOString().slice(0, 10);
  const [checked, setChecked] = useState<string[]>(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(ROUTINE_KEY) || '{}');
      return raw.date === todayKey && Array.isArray(raw.done) ? raw.done : [];
    } catch {
      return [];
    }
  });

  const toggle = (id: string) => {
    setChecked((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(ROUTINE_KEY, JSON.stringify({ date: todayKey, done: next }));
      } catch {
        // ignore
      }
      if (!prev.includes(id)) playPuzzleSuccessSound();
      return next;
    });
  };

  const pct = Math.round((checked.length / DAILY_ROUTINE_ITEMS.length) * 100);

  return (
    <div className="bg-[#0d0d12] p-5 rounded-xl border border-white/5 max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-extrabold text-white">
            {isAr ? 'الروتين التدريبي اليومي' : 'Daily Training Routine'}
          </h2>
          <p className="text-xs text-[#a1a1aa] tabular-nums">{todayKey}</p>
        </div>
        <div className="text-2xl font-mono font-extrabold text-[#e4e4e7] tabular-nums">{pct}%</div>
      </div>

      <div className="w-full h-2.5 bg-[#16161c] rounded-full overflow-hidden">
        <div className="h-full bg-[#e4e4e7] transition-all" style={{ width: `${pct}%` }} />
      </div>

      <div className="space-y-2">
        {DAILY_ROUTINE_ITEMS.map((item) => {
          const done = checked.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggle(item.id)}
              className={`w-full text-start px-4 py-3 rounded-lg border flex items-center gap-3 transition-colors cursor-pointer ${
                done
                  ? 'bg-[#e4e4e7]/15 border-[#e4e4e7]/50 text-[#ffffff]'
                  : 'bg-[#121218] border-white/5 text-white hover:border-white/20'
              }`}
            >
              <CheckSquare className={`w-5 h-5 shrink-0 ${done ? 'text-[#e4e4e7]' : 'text-[#6d6963]'}`} />
              <span className={`text-sm font-bold ${done ? 'line-through opacity-85' : ''}`}>
                {isAr ? item.ar : item.en}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* ---------- 11. Personal Study Notebook ---------- */
const StudyNotebookTool: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const [notes, setNotes] = useState<StudyNote[]>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(NOTES_KEY) || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const persist = (next: StudyNote[]) => {
    setNotes(next);
    try {
      localStorage.setItem(NOTES_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const addNote = () => {
    if (!title.trim() && !body.trim()) return;
    const item: StudyNote = {
      id: `${Date.now()}`,
      title: title.trim() || (isAr ? 'ملاحظة شطرنج' : 'Chess Note'),
      body: body.trim(),
      pinned: false,
      updatedAt: new Date().toLocaleDateString(isAr ? 'ar-SA' : 'en-US'),
    };
    persist([item, ...notes]);
    setTitle('');
    setBody('');
  };

  const sorted = [...notes].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-5 bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-3">
        <h2 className="text-base font-extrabold text-white">
          {isAr ? 'إضافة ملاحظة جديدة' : 'New Study Note'}
        </h2>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={isAr ? 'عنوان الملاحظة (مثلاً: الدفاع الصقلي)' : 'Note title (e.g. Sicilian defense)'}
          className="w-full px-3 py-2 rounded-lg bg-[#08080b] border border-white/10 text-sm text-white focus:border-[#e4e4e7] focus:outline-none"
        />
        <textarea
          rows={5}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={isAr ? 'دوّن الأفكار، الفخاخ، أو النقلات المهمة...' : 'Write ideas, traps, or key moves...'}
          className="w-full px-3 py-2 rounded-lg bg-[#08080b] border border-white/10 text-sm text-white focus:border-[#e4e4e7] focus:outline-none resize-none"
        />
        <button
          type="button"
          onClick={addNote}
          className="w-full py-2.5 rounded-lg chess-btn-primary text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{isAr ? 'حفظ الملاحظة' : 'Save Note'}</span>
        </button>
      </div>

      <div className="lg:col-span-7 space-y-2.5">
        {sorted.length === 0 ? (
          <div className="bg-[#0d0d12] p-8 rounded-xl border border-white/5 text-center text-sm text-[#a1a1aa]">
            {isAr ? 'دفتر الدراسة فارغ. احفظ أفكار افتتاحياتك وملاحظاتك هنا.' : 'Your notebook is empty. Save opening ideas and lessons here.'}
          </div>
        ) : (
          sorted.map((n) => (
            <div
              key={n.id}
              className={`bg-[#0d0d12] p-4 rounded-xl border space-y-1.5 ${
                n.pinned ? 'border-[#f4f4f5]/50' : 'border-white/5'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-extrabold text-white text-sm">{n.title}</div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] text-[#a1a1aa] tabular-nums">{n.updatedAt}</span>
                  <button
                    type="button"
                    onClick={() => persist(notes.map((x) => (x.id === n.id ? { ...x, pinned: !x.pinned } : x)))}
                    className={`p-1.5 rounded cursor-pointer ${n.pinned ? 'text-[#f4f4f5]' : 'text-[#71717a] hover:text-white'}`}
                    aria-label="Pin note"
                  >
                    <Pin className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => persist(notes.filter((x) => x.id !== n.id))}
                    className="p-1.5 rounded text-[#71717a] hover:text-[#e06356] cursor-pointer"
                    aria-label="Delete note"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              {n.body && <p className="text-xs sm:text-sm text-[#a1a1aa] whitespace-pre-wrap">{n.body}</p>}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

/* ---------- 12. Bilingual Chess Glossary ---------- */
const GlossaryTool: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  const [query, setQuery] = useState('');
  const [cat, setCat] = useState<'all' | 'tactics' | 'strategy' | 'endgame' | 'rules'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CHESS_GLOSSARY.filter((t) => {
      if (cat !== 'all' && t.category !== cat) return false;
      if (!q) return true;
      return (
        t.termAr.toLowerCase().includes(q) ||
        t.termEn.toLowerCase().includes(q) ||
        t.defAr.toLowerCase().includes(q) ||
        t.defEn.toLowerCase().includes(q)
      );
    });
  }, [query, cat]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-[#a1a1aa] absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isAr ? 'ابحث في المصطلحات...' : 'Search chess terms...'}
            className="w-full ps-9 pe-3 py-2 rounded-lg bg-[#0d0d12] border border-white/10 text-sm text-white focus:border-[#e4e4e7] focus:outline-none"
          />
        </div>
        {(['all', 'tactics', 'strategy', 'endgame', 'rules'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
              cat === c
                ? 'bg-[#e4e4e7]/25 border-[#e4e4e7] text-white'
                : 'bg-[#0d0d12] border-white/5 text-[#a1a1aa]'
            }`}
          >
            {c === 'all'
              ? isAr ? 'الكل' : 'All'
              : c === 'tactics'
              ? isAr ? 'تكتيك' : 'Tactics'
              : c === 'strategy'
              ? isAr ? 'استراتيجية' : 'Strategy'
              : c === 'endgame'
              ? isAr ? 'نهايات' : 'Endgame'
              : isAr ? 'قوانين' : 'Rules'}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((t) => (
          <div key={t.id} className="bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-extrabold text-white">{isAr ? t.termAr : t.termEn}</div>
              <span className="text-[10px] font-bold uppercase text-[#f4f4f5]">
                {t.category}
              </span>
            </div>
            <p className="text-xs text-[#a1a1aa] leading-relaxed">{isAr ? t.defAr : t.defEn}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ---------- 20. Golden Rules Cheat-Sheet ---------- */
const GoldenRulesTool: React.FC<{ isAr: boolean }> = ({ isAr }) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {GOLDEN_RULES.map((grp) => (
        <div key={grp.id} className="bg-[#0d0d12] p-4 rounded-xl border border-white/5 space-y-3">
          <h3 className="text-base font-extrabold" style={{ color: grp.accentHex }}>
            {isAr ? grp.titleAr : grp.titleEn}
          </h3>
          <ul className="space-y-2.5">
            {grp.rules.map((r, idx) => (
              <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-[#d4d4d8] leading-relaxed">
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono font-black text-[#08080b] shrink-0 mt-0.5 tabular-nums"
                  style={{ backgroundColor: grp.accentHex }}
                >
                  {idx + 1}
                </span>
                <span>{isAr ? r.ar : r.en}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
};
