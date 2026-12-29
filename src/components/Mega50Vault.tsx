import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Sparkles,
  Search,
  Check,
  Copy,
  Download,
  RotateCcw,
  Play,
  Pause,
  Plus,
  Trash2,
  Shuffle,
  Volume2,
  Box,
  Globe,
  BarChart3,
  Keyboard,
  X,
} from 'lucide-react';
import {
  HANDICAP_IDEAS,
  LEGEND_WALL_NAMES,
  MEGA_50_FEATURES,
  MEGA_CATEGORIES,
  MegaCategory,
  ROULETTE_OPENINGS,
  findKnightShortestPath,
  generateChess960,
} from '../data/mega50Catalog';
import { BoardTheme, Language, SoundPack, UserProfile } from '../types/chess';
import { MiniBoard } from './ChessBoard';
import { copyToClipboard, downloadTextFile } from '../utils/export';
import { previewSoundPack, setSoundPack } from '../utils/sound';

interface Mega50VaultProps {
  profile: UserProfile;
  lang: Language;
  onUpdateProfile?: (updater: (prev: UserProfile) => UserProfile) => void;
  onAnalyzePgn?: (pgn: string) => void;
}

const VAULT_STATE_KEY = 'arabchess_mega50_v1';

interface SavedVaultData {
  goalElo: number;
  repertoire: Array<{ id: string; color: 'w' | 'b'; name: string; line: string }>;
  blunders: Array<{ id: string; text: string; lesson: string }>;
  warmup: Record<string, boolean>;
  packing: Record<string, boolean>;
  principles: Record<string, boolean>;
  backRank: Record<string, boolean>;
  sessionW: number;
  sessionD: number;
  sessionL: number;
  favLegends: string[];
  teamAName: string;
  teamBName: string;
  teamAScore: number;
  teamBScore: number;
}

function defaultVaultData(): SavedVaultData {
  return {
    goalElo: 1200,
    repertoire: [
      { id: 'r1', color: 'w', name: 'الافتتاح الإيطالي', line: '1. e4 e5 2. Nf3 Nc6 3. Bc4' },
      { id: 'r2', color: 'b', name: 'الدفاع الصقلي', line: '1. e4 c5' },
    ],
    blunders: [],
    warmup: {},
    packing: {},
    principles: {},
    backRank: {},
    sessionW: 0,
    sessionD: 0,
    sessionL: 0,
    favLegends: ['fischer', 'tal', 'carlsen'],
    teamAName: 'فريق الصقور',
    teamBName: 'فريق الفرسان',
    teamAScore: 0,
    teamBScore: 0,
  };
}

function loadVaultData(): SavedVaultData {
  try {
    const raw = localStorage.getItem(VAULT_STATE_KEY);
    if (!raw) return defaultVaultData();
    return { ...defaultVaultData(), ...JSON.parse(raw) };
  } catch {
    return defaultVaultData();
  }
}

const PIECE_VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

function isLightSquare(sq: string): boolean | null {
  if (!/^[a-h][1-8]$/.test(sq)) return null;
  const f = sq.charCodeAt(0) - 97;
  const r = parseInt(sq[1], 10) - 1;
  return (f + r) % 2 === 1;
}

function randomSquare(): string {
  return `${String.fromCharCode(97 + Math.floor(Math.random() * 8))}${1 + Math.floor(Math.random() * 8)}`;
}

export const Mega50Vault: React.FC<Mega50VaultProps> = ({
  profile,
  lang,
  onUpdateProfile,
  onAnalyzePgn,
}) => {
  const isAr = lang === 'ar';
  const [cat, setCat] = useState<MegaCategory>('all');
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<number>(1);
  const [saved, setSaved] = useState<SavedVaultData>(() => loadVaultData());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(VAULT_STATE_KEY, JSON.stringify(saved));
    } catch {
      // ignore quota errors
    }
  }, [saved]);

  const doCopy = async (key: string, text: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    }
  };

  // Interactive Tool States
  const [tprOppAvg, setTprOppAvg] = useState(1400);
  const [tprScore, setTprScore] = useState(6);
  const [tprGames, setTprGames] = useState(9);

  const [winMyElo, setWinMyElo] = useState(profile.ratings.rapid);
  const [winOppElo, setWinOppElo] = useState(profile.ratings.rapid + 100);

  const [fenStr, setFenStr] = useState('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3');
  const [sqA, setSqA] = useState('e4');
  const [sqB, setSqB] = useState('h7');
  const [pgnCalc, setPgnCalc] = useState('1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7');
  const [swissPlayers, setSwissPlayers] = useState(24);
  const [timeMins, setTimeMins] = useState(10);
  const [timeInc, setTimeInc] = useState(0);
  const [timeMoves, setTimeMoves] = useState(40);

  const [pawnWRank, setPawnWRank] = useState(4);
  const [pawnBRank, setPawnBRank] = useState(6);
  const [kingA, setKingA] = useState('e4');
  const [kingB, setKingB] = useState('e6');
  const [cctCount, setCctCount] = useState({ c: 0, cap: 0, t: 0 });
  const [quizSq, setQuizSq] = useState(() => randomSquare());
  const [quizScore, setQuizScore] = useState({ ok: 0, total: 0 });
  const [quizFeedback, setQuizFeedback] = useState<string>('');
  const [tradeA, setTradeA] = useState({ q: 0, r: 1, b: 0, n: 0, p: 1 });
  const [tradeB, setTradeB] = useState({ q: 0, r: 0, b: 1, n: 1, p: 0 });
  const [breathRunning, setBreathRunning] = useState(false);
  const [breathTick, setBreathTick] = useState(0);
  const [reflexRunning, setReflexRunning] = useState(false);
  const [reflexLeft, setReflexLeft] = useState(15);
  const [reflexTaps, setReflexTaps] = useState(0);
  const [rulePawnRank, setRulePawnRank] = useState(5);
  const [ruleKingDist, setRuleKingDist] = useState(4);
  const [ruleTurnPawn, setRuleTurnPawn] = useState(true);

  const [newRepName, setNewRepName] = useState('');
  const [newRepLine, setNewRepLine] = useState('');
  const [newRepColor, setNewRepColor] = useState<'w' | 'b'>('w');
  const [newBlunder, setNewBlunder] = useState('');
  const [newLesson, setNewLesson] = useState('');
  const [reflectText, setReflectText] = useState('');
  const [pomoSec, setPomoSec] = useState(25 * 60);
  const [pomoRunning, setPomoRunning] = useState(false);
  const [pomoMode, setPomoMode] = useState<'study' | 'break'>('study');
  const [sleepHours, setSleepHours] = useState(7);
  const [energy, setEnergy] = useState(7);

  const [buchholzInput, setBuchholzInput] = useState('4, 3.5, 5, 2.5, 4.5, 3');
  const [pairNames, setPairNames] = useState('أحمد\nمحمد\nخالد\nعمر\nسارة\nريم\nيوسف\nليلى');
  const [pairsOut, setPairsOut] = useState<Array<[string, string]>>([]);
  const [handicapIdx, setHandicapIdx] = useState(0);
  const [rouletteIdx, setRouletteIdx] = useState(0);
  const [fischer, setFischer] = useState(() => generateChess960(518));
  const [hdrEvent, setHdrEvent] = useState('بطولة شطرنج العرب');
  const [hdrSite, setHdrSite] = useState('ArabChess Arena');
  const [hdrWhite, setHdrWhite] = useState(profile.username);
  const [hdrBlack, setHdrBlack] = useState('المنافس');
  const [tickerTitle, setTickerTitle] = useState('مباراة نارية مباشرة — تحدي البليتز!');

  // Breath timer 4-7-8 (19s cycle)
  useEffect(() => {
    if (!breathRunning) return;
    const t = setInterval(() => setBreathTick((v) => (v + 1) % 19), 1000);
    return () => clearInterval(t);
  }, [breathRunning]);

  // Reflex timer 15s
  useEffect(() => {
    if (!reflexRunning) return;
    const t = setInterval(() => {
      setReflexLeft((v) => {
        if (v <= 1) {
          setReflexRunning(false);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [reflexRunning]);

  // Pomodoro timer
  useEffect(() => {
    if (!pomoRunning) return;
    const t = setInterval(() => {
      setPomoSec((v) => {
        if (v <= 1) {
          setPomoRunning(false);
          return 0;
        }
        return v - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [pomoRunning]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MEGA_50_FEATURES.filter((f) => {
      if (cat !== 'all' && f.category !== cat) return false;
      if (!q) return true;
      return (
        String(f.id) === q ||
        f.titleAr.toLowerCase().includes(q) ||
        f.titleEn.toLowerCase().includes(q) ||
        f.descAr.toLowerCase().includes(q) ||
        f.descEn.toLowerCase().includes(q)
      );
    });
  }, [cat, query]);

  const activeMeta = MEGA_50_FEATURES.find((f) => f.id === activeId) || MEGA_50_FEATURES[0];

  const renderToolBody = () => {
    switch (activeId) {
      case 1: {
        const pct = Math.max(0.01, Math.min(0.99, tprScore / Math.max(1, tprGames)));
        const dp = -400 * Math.log10(1 / pct - 1);
        const tpr = Math.round(tprOppAvg + dp);
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="text-xs text-[#a1a1aa] space-y-1 block">
                <span>{isAr ? 'متوسط تصنيف الخصوم' : 'Opponent Avg Elo'}</span>
                <input type="number" value={tprOppAvg} onChange={(e) => setTprOppAvg(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" />
              </label>
              <label className="text-xs text-[#a1a1aa] space-y-1 block">
                <span>{isAr ? 'نقاطك' : 'Your Score'}</span>
                <input type="number" step="0.5" value={tprScore} onChange={(e) => setTprScore(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" />
              </label>
              <label className="text-xs text-[#a1a1aa] space-y-1 block">
                <span>{isAr ? 'عدد المباريات' : 'Total Games'}</span>
                <input type="number" min="1" value={tprGames} onChange={(e) => setTprGames(Math.max(1, Number(e.target.value) || 1))} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" />
              </label>
            </div>
            <div className="p-4 rounded-xl bg-[#09090d] border border-[#5fa4c7]/40 text-center">
              <div className="text-xs text-[#a1a1aa]">{isAr ? 'تقييم الأداء التقديري (TPR)' : 'Performance Rating (TPR)'}</div>
              <div className="text-3xl font-mono font-extrabold text-[#5fa4c7] mt-1 tabular-nums">{tpr}</div>
            </div>
          </div>
        );
      }

      case 2: {
        const exp = 1 / (1 + Math.pow(10, (winOppElo - winMyElo) / 400));
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="text-xs text-[#a1a1aa] space-y-1 block">
                <span>{isAr ? 'تصنيفك' : 'Your Elo'}</span>
                <input type="number" value={winMyElo} onChange={(e) => setWinMyElo(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" />
              </label>
              <label className="text-xs text-[#a1a1aa] space-y-1 block">
                <span>{isAr ? 'تصنيف الخصم' : 'Opponent Elo'}</span>
                <input type="number" value={winOppElo} onChange={(e) => setWinOppElo(Number(e.target.value) || 0)} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" />
              </label>
            </div>
            <div className="p-4 rounded-xl bg-[#09090d] border border-[#e4e4e7]/40 space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-[#e4e4e7]">{isAr ? 'احتمال تفوقك' : 'Your Expected Score'}</span>
                <span className="font-mono text-white tabular-nums">{(exp * 100).toFixed(1)}%</span>
              </div>
              <div className="h-3 rounded-full bg-[#16161c] overflow-hidden">
                <div className="h-full bg-[#e4e4e7]" style={{ width: `${Math.max(2, exp * 100)}%` }} />
              </div>
            </div>
          </div>
        );
      }

      case 3: {
        let content: React.ReactNode = <div className="text-xs text-[#ff8784]">{isAr ? 'FEN غير صالح' : 'Invalid FEN'}</div>;
        try {
          const c = new Chess(fenStr);
          let wVal = 0;
          let bVal = 0;
          const counts: Record<string, number> = {};
          for (const row of c.board()) {
            for (const p of row) {
              if (!p) continue;
              const k = `${p.color}${p.type}`;
              counts[k] = (counts[k] || 0) + 1;
              if (p.color === 'w') wVal += PIECE_VAL[p.type];
              else bVal += PIECE_VAL[p.type];
            }
          }
          const diff = wVal - bVal;
          content = (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="p-2.5 rounded bg-[#09090d] border border-white/5"><div className="text-[11px] text-[#a1a1aa]">{isAr ? 'الأبيض' : 'White'}</div><div className="text-xl font-mono font-extrabold text-white">{wVal}</div></div>
                <div className="p-2.5 rounded bg-[#09090d] border border-white/5"><div className="text-[11px] text-[#a1a1aa]">{isAr ? 'الأسود' : 'Black'}</div><div className="text-xl font-mono font-extrabold text-white">{bVal}</div></div>
                <div className="p-2.5 rounded bg-[#09090d] border border-[#e4e4e7]/40"><div className="text-[11px] text-[#a1a1aa]">{isAr ? 'الفارق' : 'Balance'}</div><div className="text-xl font-mono font-extrabold text-[#e4e4e7]">{diff > 0 ? `+${diff}` : diff}</div></div>
              </div>
              <div className="max-w-[240px] mx-auto"><MiniBoard fen={fenStr} theme={profile.preferences.boardTheme} /></div>
            </div>
          );
        } catch {
          // keep error
        }
        return (
          <div className="space-y-2.5">
            <input type="text" value={fenStr} onChange={(e) => setFenStr(e.target.value)} dir="ltr" className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs font-mono text-white" />
            {content}
          </div>
        );
      }

      case 4: {
        let info: React.ReactNode = <div className="text-xs text-[#ff8784]">{isAr ? 'FEN غير صالح' : 'Invalid FEN'}</div>;
        try {
          const c = new Chess(fenStr);
          const leg = c.moves();
          const castle = fenStr.split(' ')[2] || '-';
          info = (
            <div className="space-y-2.5">
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded bg-[#09090d] text-[#e4e4e7]">{isAr ? `الدور: ${c.turn() === 'w' ? 'الأبيض' : 'الأسود'}` : `Turn: ${c.turn() === 'w' ? 'White' : 'Black'}`}</span>
                <span className="px-2.5 py-1 rounded bg-[#09090d] text-[#f4f4f5]">{isAr ? `حقوق التبييت: ${castle}` : `Castling: ${castle}`}</span>
                <span className="px-2.5 py-1 rounded bg-[#09090d] text-[#5fa4c7] tabular-nums">{isAr ? `النقلات القانونية: ${leg.length}` : `Legal moves: ${leg.length}`}</span>
                {c.inCheck() && <span className="px-2.5 py-1 rounded bg-[#ca3431]/30 text-[#ff8784]">{isAr ? 'كش ملك!' : 'IN CHECK!'}</span>}
              </div>
              <div className="p-3 rounded bg-[#09090d] font-mono text-xs text-[#e4e4e7] leading-relaxed" dir="ltr">{leg.join('  ·  ')}</div>
            </div>
          );
        } catch {
          // keep error
        }
        return (
          <div className="space-y-2.5">
            <input type="text" value={fenStr} onChange={(e) => setFenStr(e.target.value)} dir="ltr" className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs font-mono text-white" />
            {info}
          </div>
        );
      }

      case 5: {
        const clean = sqA.trim().toLowerCase();
        const light = isLightSquare(clean);
        return (
          <div className="space-y-3">
            <input type="text" maxLength={2} value={sqA} onChange={(e) => setSqA(e.target.value.toLowerCase())} dir="ltr" placeholder="e4" className="w-32 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono text-center text-lg" />
            {light === null ? (
              <div className="text-xs text-[#a1a1aa]">{isAr ? 'اكتب مربعاً صحيحاً بين a1 و h8.' : 'Enter a valid square from a1 to h8.'}</div>
            ) : (
              <div className="flex items-center gap-4 p-4 rounded-xl bg-[#09090d] border border-white/10">
                <div className="w-16 h-16 rounded-lg border-2 border-[#e4e4e7] shrink-0" style={{ backgroundColor: light ? '#ebecd0' : '#739552' }} />
                <div>
                  <div className="text-lg font-extrabold text-white">{light ? (isAr ? 'مربع فاتح (أبيض)' : 'Light Square') : isAr ? 'مربع غامق (أخضر/أسود)' : 'Dark Square'}</div>
                  <div className="text-xs text-[#a1a1aa] font-mono" dir="ltr">{clean}</div>
                </div>
              </div>
            )}
          </div>
        );
      }

      case 6: {
        const path = findKnightShortestPath(sqA.trim().toLowerCase(), sqB.trim().toLowerCase());
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <input type="text" maxLength={2} value={sqA} onChange={(e) => setSqA(e.target.value.toLowerCase())} dir="ltr" className="w-24 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono text-center" />
              <input type="text" maxLength={2} value={sqB} onChange={(e) => setSqB(e.target.value.toLowerCase())} dir="ltr" className="w-24 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono text-center" />
            </div>
            {path.length > 0 ? (
              <div className="p-4 rounded-xl bg-[#09090d] border border-[#e4e4e7]/40 space-y-2">
                <div className="text-xs text-[#ffffff] font-bold">{isAr ? `أقصر مسار: ${path.length - 1} قفزة` : `Shortest path: ${path.length - 1} hops`}</div>
                <div className="font-mono text-sm font-extrabold text-white" dir="ltr">{path.join('  →  ')}</div>
              </div>
            ) : (
              <div className="text-xs text-[#ff8784]">{isAr ? 'أدخل مربعين صحيحين (a1 - h8)' : 'Enter two valid squares (a1 - h8)'}</div>
            )}
          </div>
        );
      }

      case 7: {
        const a = sqA.trim().toLowerCase();
        const b = sqB.trim().toLowerCase();
        const valid = /^[a-h][1-8]$/.test(a) && /^[a-h][1-8]$/.test(b);
        const df = valid ? Math.abs(a.charCodeAt(0) - b.charCodeAt(0)) : 0;
        const dr = valid ? Math.abs(parseInt(a[1], 10) - parseInt(b[1], 10)) : 0;
        const sameRank = valid && dr === 0 && df > 0;
        const sameFile = valid && df === 0 && dr > 0;
        const sameDiag = valid && df === dr && df > 0;
        return (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input type="text" maxLength={2} value={sqA} onChange={(e) => setSqA(e.target.value.toLowerCase())} dir="ltr" className="w-24 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono text-center" />
              <input type="text" maxLength={2} value={sqB} onChange={(e) => setSqB(e.target.value.toLowerCase())} dir="ltr" className="w-24 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono text-center" />
            </div>
            <div className="p-4 rounded-xl bg-[#09090d] text-sm font-bold text-white">
              {sameRank
                ? isAr ? '✅ على نفس الصف (القلعة / الوزير)' : '✅ Same Rank (Rook / Queen)'
                : sameFile
                ? isAr ? '✅ على نفس العمود (القلعة / الوزير)' : '✅ Same File (Rook / Queen)'
                : sameDiag
                ? isAr ? '✅ على نفس القطر (الفيل / الوزير)' : '✅ Same Diagonal (Bishop / Queen)'
                : isAr ? '❌ ليسا على خط مباشر واحد' : '❌ Not on a shared straight/diagonal line'}
            </div>
          </div>
        );
      }

      case 8: {
        try {
          const c = new Chess();
          c.loadPgn(pgnCalc);
          const hist = c.history({ verbose: true });
          const caps = hist.filter((m) => m.captured).length;
          const chks = hist.filter((m) => m.san.includes('+')).length;
          return (
            <div className="space-y-2.5">
              <textarea value={pgnCalc} onChange={(e) => setPgnCalc(e.target.value)} dir="ltr" rows={3} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs font-mono text-white" />
              <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                <div className="p-3 rounded bg-[#09090d]"><div className="text-[11px] text-[#a1a1aa]">{isAr ? 'نقلات كاملة' : 'Full Moves'}</div><div className="text-xl font-mono font-extrabold text-white">{Math.ceil(hist.length / 2)}</div></div>
                <div className="p-3 rounded bg-[#09090d]"><div className="text-[11px] text-[#a1a1aa]">{isAr ? 'الأخذ' : 'Captures'}</div><div className="text-xl font-mono font-extrabold text-[#e6912c]">{caps}</div></div>
                <div className="p-3 rounded bg-[#09090d]"><div className="text-[11px] text-[#a1a1aa]">{isAr ? 'الكشات' : 'Checks'}</div><div className="text-xl font-mono font-extrabold text-[#5fa4c7]">{chks}</div></div>
              </div>
            </div>
          );
        } catch {
          return (
            <div className="space-y-2">
              <textarea value={pgnCalc} onChange={(e) => setPgnCalc(e.target.value)} dir="ltr" rows={3} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs font-mono text-white" />
              <div className="text-xs text-[#ff8784]">{isAr ? 'نص PGN غير صالح.' : 'Invalid PGN.'}</div>
            </div>
          );
        }
      }

      case 9: {
        const rounds = Math.max(1, Math.ceil(Math.log2(Math.max(2, swissPlayers))));
        return (
          <div className="space-y-3">
            <label className="text-xs text-[#a1a1aa] block space-y-1">
              <span>{isAr ? 'عدد اللاعبين المشاركين' : 'Number of Players'}</span>
              <input type="number" min={2} value={swissPlayers} onChange={(e) => setSwissPlayers(Math.max(2, Number(e.target.value) || 2))} className="w-40 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" />
            </label>
            <div className="p-4 rounded-xl bg-[#09090d] border border-[#f4f4f5]/40 text-center">
              <div className="text-xs text-[#a1a1aa]">{isAr ? 'عدد الجولات المثالي (سويسري)' : 'Recommended Swiss Rounds'}</div>
              <div className="text-3xl font-mono font-extrabold text-[#f4f4f5] tabular-nums">{rounds}</div>
            </div>
          </div>
        );
      }

      case 10: {
        const secPerMove = Math.round((timeMins * 60 + timeMoves * timeInc) / Math.max(1, timeMoves));
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-[#a1a1aa] block space-y-1"><span>{isAr ? 'الدقائق' : 'Minutes'}</span><input type="number" min={1} value={timeMins} onChange={(e) => setTimeMins(Math.max(1, Number(e.target.value) || 1))} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" /></label>
              <label className="text-xs text-[#a1a1aa] block space-y-1"><span>{isAr ? 'الزيادة (ث)' : 'Inc (s)'}</span><input type="number" min={0} value={timeInc} onChange={(e) => setTimeInc(Math.max(0, Number(e.target.value) || 0))} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" /></label>
              <label className="text-xs text-[#a1a1aa] block space-y-1"><span>{isAr ? 'عدد النقلات' : 'Moves'}</span><input type="number" min={10} value={timeMoves} onChange={(e) => setTimeMoves(Math.max(10, Number(e.target.value) || 10))} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" /></label>
            </div>
            <div className="p-4 rounded-xl bg-[#09090d] text-center border border-[#e4e4e7]/40">
              <div className="text-xs text-[#a1a1aa]">{isAr ? 'متوسط الزمن المتاح لكل نقلة' : 'Budget per Move'}</div>
              <div className="text-3xl font-mono font-extrabold text-[#e4e4e7] tabular-nums">{secPerMove}{isAr ? ' ث' : 's'}</div>
            </div>
          </div>
        );
      }

      case 11: {
        const wSteps = 8 - pawnWRank;
        const bSteps = pawnBRank - 1;
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 block text-[#a1a1aa]"><span>{isAr ? `صف البيدق الأبيض: ${pawnWRank}` : `White Pawn Rank: ${pawnWRank}`}</span><input type="range" min={2} max={7} value={pawnWRank} onChange={(e) => setPawnWRank(Number(e.target.value))} className="w-full accent-[#e4e4e7]" /></label>
              <label className="space-y-1 block text-[#a1a1aa]"><span>{isAr ? `صف البيدق الأسود: ${pawnBRank}` : `Black Pawn Rank: ${pawnBRank}`}</span><input type="range" min={2} max={7} value={pawnBRank} onChange={(e) => setPawnBRank(Number(e.target.value))} className="w-full accent-[#e6912c]" /></label>
            </div>
            <div className="p-4 rounded-xl bg-[#09090d] text-sm font-bold text-white">
              {wSteps < bSteps
                ? isAr ? `الأبيض يترقى أولاً بفارق ${bSteps - wSteps} نقلة!` : `White promotes ${bSteps - wSteps} move(s) faster!`
                : bSteps < wSteps
                ? isAr ? `الأسود يترقى أولاً بفارق ${wSteps - bSteps} نقلة!` : `Black promotes ${wSteps - bSteps} move(s) faster!`
                : isAr ? 'سباق متعادل! البادئ باللعب يترقى أولاً.' : 'Dead heat! Whoever moves first queens first.'}
            </div>
          </div>
        );
      }

      case 12: {
        const af = kingA.charCodeAt(0) - 97;
        const ar = parseInt(kingA[1], 10) - 1;
        const bf = kingB.charCodeAt(0) - 97;
        const br = parseInt(kingB[1], 10) - 1;
        const direct = /^[a-h][1-8]$/.test(kingA) && /^[a-h][1-8]$/.test(kingB) && ((af === bf && Math.abs(ar - br) === 2) || (ar === br && Math.abs(af - bf) === 2));
        return (
          <div className="space-y-3">
            <div className="flex gap-2">
              <input type="text" maxLength={2} value={kingA} onChange={(e) => setKingA(e.target.value.toLowerCase())} dir="ltr" className="w-24 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono text-center" />
              <input type="text" maxLength={2} value={kingB} onChange={(e) => setKingB(e.target.value.toLowerCase())} dir="ltr" className="w-24 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono text-center" />
            </div>
            <div className="p-4 rounded-xl bg-[#09090d] text-sm font-bold text-white">
              {direct
                ? isAr ? '✅ تقابل مباشر! من ليس عليه الدور يمتلك الأفضلية.' : '✅ Direct Opposition! Player NOT to move holds it.'
                : isAr ? 'ليس تقابلاً مباشراً (المسافة المثالية مربع واحد بين الملكين).' : 'Not direct opposition (1 square between kings required).'}
            </div>
          </div>
        );
      }

      case 13:
      case 14: {
        const isBack = activeId === 13;
        const items = isBack
          ? isAr
            ? ['هل يوجد متنفس (Luft) للملك مثل h3/g3؟', 'هل قلاعك تحمي الصف الأخير؟', 'هل غياب الوزير عن الدفاع يفتح تهديد مات؟', 'هل تفحص الكشات الإجبارية قبل كل أخذ؟']
            : ['Does your king have a luft escape square?', 'Is the back rank guarded by a rook?', 'Could leaving the back rank allow a mating sac?', 'Did you scan opponent checks before capturing?']
          : isAr
          ? ['السيطرة على الوسط ببيدق e4 أو d4', 'إخراج الحصانين قبل الوزراء', 'إخراج الفيلين لخانات نشطة', 'التبييت المبكر لحماية الملك', 'تجنب تحريك نفس القطعة مرتين مبكراً', 'تجنب إخراج الوزير باكراً', 'ربط القلعتين في الصف الأول', 'وضع القلاع على الأعمدة المفتوحة', 'مراقبة مربعات f7 / f2 الضعيفة', 'تحقيق تنسيق بين جميع القطع']
          : ['Control the center with pawns', 'Develop knights toward the center', 'Develop bishops actively', 'Castle early for king safety', 'Avoid moving the same piece twice', 'Avoid premature queen sorties', 'Connect both rooks', 'Place rooks on open files', 'Watch f7/f2 weaknesses', 'Keep all pieces coordinated'];
        const stateObj = isBack ? saved.backRank : saved.principles;
        const field = isBack ? 'backRank' : 'principles';
        const checkedCount = items.filter((_, i) => stateObj[`i${i}`]).length;
        return (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#e4e4e7] tabular-nums">{checkedCount}/{items.length}</div>
            {items.map((label, i) => {
              const checked = Boolean(stateObj[`i${i}`]);
              return (
                <button key={label} type="button" onClick={() => setSaved((s) => ({ ...s, [field]: { ...s[field], [`i${i}`]: !checked } }))} className={`w-full text-start px-3 py-2 rounded-lg border flex items-center gap-2.5 text-xs font-bold cursor-pointer ${checked ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/50 text-[#f4f4f5]' : 'bg-[#09090d] border-white/10 text-[#e4e4e7]'}`}>
                  <Check className={`w-4 h-4 shrink-0 ${checked ? 'opacity-100' : 'opacity-25'}`} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        );
      }

      case 15:
        return (
          <div className="space-y-3">
            <p className="text-xs text-[#a1a1aa]">{isAr ? 'قبل أن تلمس أي قطعة، عدّ الكشات والأخذ والتهديدات:' : 'Before moving, count Checks, Captures & Threats:'}</p>
            <div className="grid grid-cols-3 gap-2.5 text-center">
              {[
                { key: 'c' as const, ar: 'كشات (Checks)', en: 'Checks', color: '#e06356' },
                { key: 'cap' as const, ar: 'أخذ (Captures)', en: 'Captures', color: '#e6912c' },
                { key: 't' as const, ar: 'تهديدات (Threats)', en: 'Threats', color: '#5fa4c7' },
              ].map((it) => (
                <button key={it.key} type="button" onClick={() => setCctCount((v) => ({ ...v, [it.key]: v[it.key] + 1 }))} className="p-4 rounded-xl bg-[#09090d] border border-white/10 hover:border-white/25 cursor-pointer">
                  <div className="text-2xl font-mono font-extrabold tabular-nums" style={{ color: it.color }}>{cctCount[it.key]}</div>
                  <div className="text-[11px] font-bold text-[#a1a1aa] mt-1">{isAr ? it.ar : it.en}</div>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setCctCount({ c: 0, cap: 0, t: 0 })} className="px-3 py-1.5 rounded bg-[#121218] text-xs font-bold text-white cursor-pointer">{isAr ? 'تصفير العداد' : 'Reset Counters'}</button>
          </div>
        );

      case 16: {
        const answer = (guessLight: boolean) => {
          const actual = isLightSquare(quizSq);
          const ok = guessLight === actual;
          setQuizScore((s) => ({ ok: s.ok + (ok ? 1 : 0), total: s.total + 1 }));
          setQuizFeedback(ok ? (isAr ? `صحيح! ${quizSq}` : `Correct! ${quizSq}`) : isAr ? `خطأ! ${quizSq}` : `Wrong! ${quizSq}`);
          setQuizSq(randomSquare());
        };
        return (
          <div className="space-y-3 text-center">
            <div className="text-xs text-[#a1a1aa] tabular-nums">{isAr ? `النتيجة: ${quizScore.ok}/${quizScore.total}` : `Score: ${quizScore.ok}/${quizScore.total}`}</div>
            <div className="text-4xl font-mono font-extrabold text-[#f4f4f5] py-3">{quizSq}</div>
            <div className="grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => answer(true)} className="py-3 rounded-xl bg-[#ebecd0] text-[#1c1b19] font-extrabold text-sm cursor-pointer">{isAr ? 'مربع فاتح' : 'Light'}</button>
              <button type="button" onClick={() => answer(false)} className="py-3 rounded-xl bg-[#739552] text-white font-extrabold text-sm cursor-pointer">{isAr ? 'مربع غامق' : 'Dark'}</button>
            </div>
            {quizFeedback && <div className="text-xs font-bold text-[#f4f4f5]">{quizFeedback}</div>}
          </div>
        );
      }

      case 17: {
        const sumA = tradeA.q * 9 + tradeA.r * 5 + tradeA.b * 3 + tradeA.n * 3 + tradeA.p;
        const sumB = tradeB.q * 9 + tradeB.r * 5 + tradeB.b * 3 + tradeB.n * 3 + tradeB.p;
        const labels: Array<{ k: keyof typeof tradeA; label: string }> = [
          { k: 'q', label: 'Q(9)' }, { k: 'r', label: 'R(5)' }, { k: 'b', label: 'B(3)' }, { k: 'n', label: 'N(3)' }, { k: 'p', label: 'P(1)' },
        ];
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {([
                { title: isAr ? 'الجانب أ' : 'Side A', val: tradeA, set: setTradeA, sum: sumA },
                { title: isAr ? 'الجانب ب' : 'Side B', val: tradeB, set: setTradeB, sum: sumB },
              ]).map((side) => (
                <div key={side.title} className="p-3 rounded-xl bg-[#09090d] space-y-2">
                  <div className="flex justify-between text-xs font-extrabold">
                    <span className="text-white">{side.title}</span>
                    <span className="font-mono text-[#e4e4e7] tabular-nums">{side.sum}</span>
                  </div>
                  <div className="grid grid-cols-5 gap-1">
                    {labels.map((lb) => (
                      <button key={lb.k} type="button" onClick={() => side.set((s) => ({ ...s, [lb.k]: (s[lb.k] + 1) % 5 }))} className="py-1.5 rounded bg-[#121218] text-[10px] font-mono text-white cursor-pointer">
                        {lb.label}<div className="font-extrabold text-[#f4f4f5]">{side.val[lb.k]}</div>
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-xs font-bold text-center text-[#e4e4e7]">
              {sumA === sumB ? (isAr ? 'صفقة متعادلة مادياً!' : 'Materially equal trade!') : isAr ? `الأفضلية لـ ${sumA > sumB ? 'الجانب أ' : 'الجانب ب'} بفارق +${Math.abs(sumA - sumB)}` : `${sumA > sumB ? 'Side A' : 'Side B'} leads by +${Math.abs(sumA - sumB)}`}
            </div>
          </div>
        );
      }

      case 18: {
        const phase = breathTick < 4 ? (isAr ? 'شهيق عميق' : 'Inhale') : breathTick < 11 ? (isAr ? 'احبس النفس' : 'Hold') : isAr ? 'زفير هادئ' : 'Exhale';
        const sec = breathTick < 4 ? 4 - breathTick : breathTick < 11 ? 11 - breathTick : 19 - breathTick;
        return (
          <div className="text-center space-y-3 py-2">
            <div className="w-28 h-28 mx-auto rounded-full border-4 border-[#e4e4e7] bg-[#e4e4e7]/15 flex flex-col items-center justify-center">
              <div className="text-2xl font-mono font-extrabold text-white">{sec}s</div>
              <div className="text-xs font-bold text-[#f4f4f5]">{breathRunning ? phase : isAr ? 'جاهز' : 'Ready'}</div>
            </div>
            <button type="button" onClick={() => { setBreathRunning((r) => !r); if (!breathRunning) setBreathTick(0); }} className="px-5 py-2.5 rounded-lg chess-btn-primary text-xs font-extrabold cursor-pointer">
              {breathRunning ? (isAr ? 'إيقاف' : 'Stop') : isAr ? 'ابدأ التنفس 4-7-8' : 'Start 4-7-8 Calm'}
            </button>
          </div>
        );
      }

      case 19:
        return (
          <div className="text-center space-y-3 py-2">
            <div className="flex justify-center gap-4 text-sm font-mono font-extrabold tabular-nums">
              <span className="text-[#f4f4f5]">{reflexLeft}s</span>
              <span className="text-[#e4e4e7]">{isAr ? `الضغطات: ${reflexTaps}` : `Taps: ${reflexTaps}`}</span>
            </div>
            {!reflexRunning ? (
              <button type="button" onClick={() => { setReflexLeft(15); setReflexTaps(0); setReflexRunning(true); }} className="px-5 py-3 rounded-xl chess-btn-primary text-sm font-extrabold cursor-pointer">{isAr ? 'ابدأ اختبار 15 ثانية' : 'Start 15s Reflex'}</button>
            ) : (
              <button type="button" onClick={() => setReflexTaps((v) => v + 1)} className="w-full py-6 rounded-xl bg-[#e6912c] hover:bg-[#f29f3a] text-white text-lg font-extrabold cursor-pointer">{isAr ? 'اضغط بأقصى سرعة!' : 'TAP FAST!'}</button>
            )}
          </div>
        );

      case 20: {
        const distPromote = 8 - rulePawnRank + (ruleTurnPawn ? -1 : 0);
        const caught = ruleKingDist <= distPromote;
        return (
          <div className="space-y-3 text-xs">
            <label className="block space-y-1 text-[#a1a1aa]"><span>{isAr ? `صف البيدق (الأبيض): ${rulePawnRank}` : `Pawn Rank: ${rulePawnRank}`}</span><input type="range" min={2} max={7} value={rulePawnRank} onChange={(e) => setRulePawnRank(Number(e.target.value))} className="w-full accent-[#e4e4e7]" /></label>
            <label className="block space-y-1 text-[#a1a1aa]"><span>{isAr ? `بُعد ملك الخصم عن مربع الترقية: ${ruleKingDist}` : `Defending King Distance: ${ruleKingDist}`}</span><input type="range" min={1} max={7} value={ruleKingDist} onChange={(e) => setRuleKingDist(Number(e.target.value))} className="w-full accent-[#e6912c]" /></label>
            <button type="button" onClick={() => setRuleTurnPawn((v) => !v)} className="px-3 py-1.5 rounded bg-[#121218] font-bold text-white cursor-pointer">{ruleTurnPawn ? (isAr ? 'الدور للبيدق' : 'Pawn to move') : isAr ? 'الدور للملك المدافع' : 'King to move'}</button>
            <div className="p-3 rounded-xl bg-[#09090d] text-sm font-bold text-white">
              {caught ? (isAr ? '✅ الملك يلحق بالبيدق داخل المربع!' : '✅ King catches the pawn!') : isAr ? '🚀 البيدق أسرع ويترقى إلى وزير!' : '🚀 Pawn escapes and promotes!'}
            </div>
          </div>
        );
      }

      case 21: {
        const cur = profile.ratings.rapid;
        const pct = Math.max(0, Math.min(100, Math.round(((cur - 100) / Math.max(1, saved.goalElo - 100)) * 100)));
        return (
          <div className="space-y-3">
            <label className="text-xs text-[#a1a1aa] block space-y-1"><span>{isAr ? 'هدف التصنيف الأسبوعي (Rapid)' : 'Target Rapid Elo'}</span><input type="number" min={150} max={3200} value={saved.goalElo} onChange={(e) => setSaved((s) => ({ ...s, goalElo: Number(e.target.value) || 1200 }))} className="w-40 px-3 py-2 rounded bg-[#09090d] border border-white/10 text-white font-mono" /></label>
            <div className="p-4 rounded-xl bg-[#09090d] space-y-2">
              <div className="flex justify-between text-xs font-bold tabular-nums"><span className="text-white">{cur} / {saved.goalElo}</span><span className="text-[#e4e4e7]">{pct}%</span></div>
              <div className="h-3 rounded-full bg-[#16161c] overflow-hidden"><div className="h-full bg-[#e4e4e7]" style={{ width: `${pct}%` }} /></div>
            </div>
          </div>
        );
      }

      case 22:
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select value={newRepColor} onChange={(e) => setNewRepColor(e.target.value as 'w' | 'b')} className="px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white"><option value="w">{isAr ? 'الأبيض' : 'White'}</option><option value="b">{isAr ? 'الأسود' : 'Black'}</option></select>
              <input value={newRepName} onChange={(e) => setNewRepName(e.target.value)} placeholder={isAr ? 'اسم الافتتاح' : 'Opening name'} className="px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
              <input value={newRepLine} onChange={(e) => setNewRepLine(e.target.value)} dir="ltr" placeholder="1. e4 e5 ..." className="px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs font-mono text-white" />
            </div>
            <button type="button" onClick={() => { if (!newRepName.trim()) return; setSaved((s) => ({ ...s, repertoire: [{ id: String(Date.now()), color: newRepColor, name: newRepName.trim(), line: newRepLine.trim() }, ...s.repertoire] })); setNewRepName(''); setNewRepLine(''); }} className="px-3 py-2 rounded chess-btn-primary text-xs font-extrabold flex items-center gap-1 cursor-pointer"><Plus className="w-3.5 h-3.5" /><span>{isAr ? 'إضافة لذخيرتي' : 'Add to Repertoire'}</span></button>
            <div className="space-y-1.5">
              {saved.repertoire.map((r) => (
                <div key={r.id} className="p-2.5 rounded-lg bg-[#09090d] flex items-center justify-between gap-2 text-xs">
                  <div><span className="font-extrabold text-white">{r.color === 'w' ? '♔' : '♚'} {r.name}</span><div className="font-mono text-[#a1a1aa]" dir="ltr">{r.line}</div></div>
                  <button type="button" onClick={() => setSaved((s) => ({ ...s, repertoire: s.repertoire.filter((x) => x.id !== r.id) }))} className="p-1 text-[#e06356] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          </div>
        );

      case 23:
        return (
          <div className="space-y-3">
            <input value={newBlunder} onChange={(e) => setNewBlunder(e.target.value)} placeholder={isAr ? 'ما الخطأ الذي وقع؟' : 'What mistake happened?'} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
            <input value={newLesson} onChange={(e) => setNewLesson(e.target.value)} placeholder={isAr ? 'ما الدرس الذي تعلمته؟' : 'What lesson did you learn?'} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
            <button type="button" onClick={() => { if (!newBlunder.trim()) return; setSaved((s) => ({ ...s, blunders: [{ id: String(Date.now()), text: newBlunder.trim(), lesson: newLesson.trim() }, ...s.blunders] })); setNewBlunder(''); setNewLesson(''); }} className="px-3 py-2 rounded chess-btn-primary text-xs font-extrabold cursor-pointer">{isAr ? 'حفظ في السجل' : 'Save Entry'}</button>
            <div className="space-y-2">
              {saved.blunders.length === 0 ? <div className="text-xs text-[#a1a1aa]">{isAr ? 'لا توجد ملاحظات بعد.' : 'No entries logged yet.'}</div> : saved.blunders.map((b) => (
                <div key={b.id} className="p-2.5 rounded-lg bg-[#09090d] flex justify-between gap-2 text-xs">
                  <div><div className="font-bold text-[#ff9b98]">{b.text}</div>{b.lesson && <div className="text-[#f4f4f5] mt-0.5">{b.lesson}</div>}</div>
                  <button type="button" onClick={() => setSaved((s) => ({ ...s, blunders: s.blunders.filter((x) => x.id !== b.id) }))} className="text-[#a1a1aa] hover:text-[#e06356] cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                </div>
              ))}
            </div>
          </div>
        );

      case 24:
      case 29: {
        const isWarm = activeId === 24;
        const items = isWarm
          ? isAr ? ['حل 3 ألغاز تكتيكية سريعة', 'راجع افتتاحك الرئيسي لدقيقة', 'اشرب كوب ماء', 'أغلق الإشعارات المشتتة', 'تذكّر: افحص الكشات والأخذ والتهديدات'] : ['Solve 3 easy warm-up puzzles', 'Review your main opening line', 'Drink a glass of water', 'Silence distractions', 'Remember: Checks, Captures, Threats']
          : isAr ? ['ساعة الشطرنج الرقمية', 'أوراق تسجيل المباريات وقلم', 'زجاجة ماء', 'وجبة خفيفة للطاقة', 'بطاقة التسجيل/الهوية'] : ['Digital chess clock', 'Scoresheets & pen', 'Water bottle', 'Light snack', 'Player ID / registration'];
        const field = isWarm ? 'warmup' : 'packing';
        return (
          <div className="space-y-2">
            {items.map((lb, i) => {
              const checked = Boolean(saved[field][`i${i}`]);
              return (
                <button key={lb} type="button" onClick={() => setSaved((s) => ({ ...s, [field]: { ...s[field], [`i${i}`]: !checked } }))} className={`w-full text-start px-3 py-2 rounded-lg border flex items-center gap-2.5 text-xs font-bold cursor-pointer ${checked ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/50 text-[#f4f4f5]' : 'bg-[#09090d] border-white/10 text-[#e4e4e7]'}`}>
                  <Check className={`w-4 h-4 shrink-0 ${checked ? 'opacity-100' : 'opacity-25'}`} />
                  <span>{lb}</span>
                </button>
              );
            })}
          </div>
        );
      }

      case 25:
        return (
          <div className="space-y-2.5">
            <textarea rows={4} value={reflectText} onChange={(e) => setReflectText(e.target.value)} placeholder={isAr ? 'ما أفضل نقلة لعبتها؟ وما اللحظة الحاسمة؟' : 'Best move played? Key turning point?'} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
            <button type="button" onClick={() => void doCopy('reflect', reflectText)} className="px-3 py-2 rounded chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer">
              {copiedKey === 'reflect' ? <Check className="w-3.5 h-3.5 text-[#e4e4e7]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'reflect' ? (isAr ? 'تم النسخ!' : 'Copied!') : isAr ? 'نسخ الملخص' : 'Copy Summary'}</span>
            </button>
          </div>
        );

      case 26: {
        const m = Math.floor(pomoSec / 60);
        const s = pomoSec % 60;
        return (
          <div className="text-center space-y-3 py-2">
            <div className="text-4xl font-mono font-extrabold text-white tabular-nums">{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}</div>
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => setPomoRunning((v) => !v)} className="px-4 py-2 rounded-lg chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer">{pomoRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}<span>{pomoRunning ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'بدء' : 'Start'}</span></button>
              <button type="button" onClick={() => { setPomoRunning(false); setPomoMode('study'); setPomoSec(25 * 60); }} className="px-3 py-2 rounded-lg chess-btn-secondary text-xs font-bold cursor-pointer">{isAr ? 'مذاكرة 25د' : 'Study 25m'}</button>
              <button type="button" onClick={() => { setPomoRunning(false); setPomoMode('break'); setPomoSec(5 * 60); }} className="px-3 py-2 rounded-lg chess-btn-secondary text-xs font-bold cursor-pointer">{isAr ? 'استراحة 5د' : 'Break 5m'}</button>
            </div>
            <div className="text-[11px] text-[#a1a1aa]">{pomoMode === 'study' ? (isAr ? 'جلسة تركيز شطرنجية' : 'Focus session') : isAr ? 'استراحة قصيرة' : 'Short break'}</div>
          </div>
        );
      }

      case 27:
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
              <button type="button" onClick={() => setSaved((s) => ({ ...s, sessionW: s.sessionW + 1 }))} className="p-4 rounded-xl bg-[#e4e4e7]/20 border border-[#e4e4e7]/40 cursor-pointer"><div className="text-2xl font-mono font-extrabold text-[#ffffff]">{saved.sessionW}</div><div className="text-xs font-bold text-white">{isAr ? 'فوز (+1)' : 'Win (+1)'}</div></button>
              <button type="button" onClick={() => setSaved((s) => ({ ...s, sessionD: s.sessionD + 1 }))} className="p-4 rounded-xl bg-[#d9c382]/15 border border-[#d9c382]/40 cursor-pointer"><div className="text-2xl font-mono font-extrabold text-[#f4f4f5]">{saved.sessionD}</div><div className="text-xs font-bold text-white">{isAr ? 'تعادل (+1)' : 'Draw (+1)'}</div></button>
              <button type="button" onClick={() => setSaved((s) => ({ ...s, sessionL: s.sessionL + 1 }))} className="p-4 rounded-xl bg-[#e06356]/15 border border-[#e06356]/40 cursor-pointer"><div className="text-2xl font-mono font-extrabold text-[#ff9b98]">{saved.sessionL}</div><div className="text-xs font-bold text-white">{isAr ? 'خسارة (+1)' : 'Loss (+1)'}</div></button>
            </div>
            <button type="button" onClick={() => setSaved((s) => ({ ...s, sessionW: 0, sessionD: 0, sessionL: 0 }))} className="px-3 py-1.5 rounded bg-[#121218] text-xs font-bold text-white cursor-pointer">{isAr ? 'تصفير الجلسة' : 'Reset Session'}</button>
          </div>
        );

      case 28:
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LEGEND_WALL_NAMES.map((leg) => {
              const fav = saved.favLegends.includes(leg.id);
              return (
                <button key={leg.id} type="button" onClick={() => setSaved((s) => ({ ...s, favLegends: fav ? s.favLegends.filter((x) => x !== leg.id) : [...s.favLegends, leg.id] }))} className={`p-3 rounded-lg border text-xs font-extrabold cursor-pointer ${fav ? 'bg-[#f4f4f5]/20 border-[#f4f4f5] text-[#f4f4f5]' : 'bg-[#09090d] border-white/10 text-[#a1a1aa]'}`}>
                  {fav ? '★ ' : ''}{isAr ? leg.ar : leg.en}
                </button>
              );
            })}
          </div>
        );

      case 30: {
        const total = sleepHours + energy;
        const advice = total >= 15 ? (isAr ? 'ممتاز! يمكنك لعب مباريات سريعة مصنّفة (10+0 أو 5+0).' : 'Peak focus! Great for rated Rapid 10+0 or Blitz 5+0.') : total >= 11 ? (isAr ? 'جيد: العب مباريات هادئة أو ألغاز وتدريب.' : 'Solid: Play relaxed Rapid or tactical puzzles.') : isAr ? 'مرهق: تجنّب المصنف اليوم، واكتفِ بمراجعة المباريات والألغاز.' : 'Low energy: Skip rated games; focus on puzzles & review.';
        return (
          <div className="space-y-3 text-xs">
            <label className="block space-y-1 text-[#a1a1aa]"><span>{isAr ? `ساعات النوم: ${sleepHours}` : `Sleep Hours: ${sleepHours}`}</span><input type="range" min={2} max={10} value={sleepHours} onChange={(e) => setSleepHours(Number(e.target.value))} className="w-full accent-[#5fa4c7]" /></label>
            <label className="block space-y-1 text-[#a1a1aa]"><span>{isAr ? `مستوى النشاط: ${energy}/10` : `Energy: ${energy}/10`}</span><input type="range" min={1} max={10} value={energy} onChange={(e) => setEnergy(Number(e.target.value))} className="w-full accent-[#e4e4e7]" /></label>
            <div className="p-3 rounded-xl bg-[#09090d] text-sm font-bold text-[#f4f4f5]">{advice}</div>
          </div>
        );
      }

      case 31: {
        const vals = buchholzInput.split(',').map((s) => parseFloat(s.trim())).filter((n) => Number.isFinite(n));
        const total = vals.reduce((a, b) => a + b, 0);
        return (
          <div className="space-y-3">
            <input value={buchholzInput} onChange={(e) => setBuchholzInput(e.target.value)} dir="ltr" className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs font-mono text-white" />
            <div className="p-4 rounded-xl bg-[#09090d] text-center border border-[#ff6ba8]/40"><div className="text-xs text-[#a1a1aa]">Buchholz Total</div><div className="text-3xl font-mono font-extrabold text-[#ff6ba8] tabular-nums">{total.toFixed(1)}</div></div>
          </div>
        );
      }

      case 32: {
        const genPairs = () => {
          const names = pairNames.split('\n').map((s) => s.trim()).filter(Boolean);
          const shuffled = [...names].sort(() => Math.random() - 0.5);
          const out: Array<[string, string]> = [];
          for (let i = 0; i < shuffled.length; i += 2) {
            out.push([shuffled[i], shuffled[i + 1] || (isAr ? 'باي (تأهل مباشر)' : 'BYE')]);
          }
          setPairsOut(out);
        };
        return (
          <div className="space-y-3">
            <textarea rows={4} value={pairNames} onChange={(e) => setPairNames(e.target.value)} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
            <button type="button" onClick={genPairs} className="px-4 py-2 rounded-lg chess-btn-primary text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"><Shuffle className="w-3.5 h-3.5" /><span>{isAr ? 'توليد القرعة' : 'Shuffle Pairings'}</span></button>
            <div className="space-y-1.5">
              {pairsOut.map((pair, idx) => (
                <div key={idx} className="p-2.5 rounded bg-[#09090d] text-xs font-bold text-white flex justify-between">
                  <span className="text-[#e4e4e7]">#{idx + 1}</span>
                  <span>{pair[0]}  ⚔️  {pair[1]}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 33:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-center">
            <div className="p-4 rounded-xl bg-[#09090d] border border-[#e4e4e7]/40 space-y-2">
              <input value={saved.teamAName} onChange={(e) => setSaved((s) => ({ ...s, teamAName: e.target.value }))} className="w-full bg-transparent text-center text-sm font-extrabold text-white focus:outline-none" />
              <div className="text-4xl font-mono font-extrabold text-[#e4e4e7] tabular-nums">{saved.teamAScore}</div>
              <div className="flex justify-center gap-2">
                <button type="button" onClick={() => setSaved((s) => ({ ...s, teamAScore: s.teamAScore + 0.5 }))} className="px-3 py-1 rounded bg-[#121218] text-xs font-bold text-white cursor-pointer">+0.5</button>
                <button type="button" onClick={() => setSaved((s) => ({ ...s, teamAScore: s.teamAScore + 1 }))} className="px-3 py-1 rounded bg-[#e4e4e7] text-xs font-bold text-[#09090b] cursor-pointer">+1</button>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[#09090d] border border-[#5fa4c7]/40 space-y-2">
              <input value={saved.teamBName} onChange={(e) => setSaved((s) => ({ ...s, teamBName: e.target.value }))} className="w-full bg-transparent text-center text-sm font-extrabold text-white focus:outline-none" />
              <div className="text-4xl font-mono font-extrabold text-[#5fa4c7] tabular-nums">{saved.teamBScore}</div>
              <div className="flex justify-center gap-2">
                <button type="button" onClick={() => setSaved((s) => ({ ...s, teamBScore: s.teamBScore + 0.5 }))} className="px-3 py-1 rounded bg-[#121218] text-xs font-bold text-white cursor-pointer">+0.5</button>
                <button type="button" onClick={() => setSaved((s) => ({ ...s, teamBScore: s.teamBScore + 1 }))} className="px-3 py-1 rounded bg-[#5fa4c7] text-xs font-bold text-white cursor-pointer">+1</button>
              </div>
            </div>
          </div>
        );

      case 34:
        return (
          <div className="space-y-3 text-center">
            <div className="p-4 rounded-xl bg-[#09090d] border border-[#e6912c]/40 text-sm font-extrabold text-white">{isAr ? HANDICAP_IDEAS[handicapIdx].ar : HANDICAP_IDEAS[handicapIdx].en}</div>
            <button type="button" onClick={() => setHandicapIdx(Math.floor(Math.random() * HANDICAP_IDEAS.length))} className="px-4 py-2 rounded-lg chess-btn-primary text-xs font-extrabold cursor-pointer">{isAr ? 'اقترح تكافؤ عشوائي' : 'Roll Handicap'}</button>
          </div>
        );

      case 35: {
        const op = ROULETTE_OPENINGS[rouletteIdx];
        return (
          <div className="space-y-3 text-center">
            <div className="p-4 rounded-xl bg-[#09090d] border border-[#e4e4e7]/40 space-y-1">
              <div className="text-lg font-extrabold text-white">{isAr ? op.ar : op.en}</div>
              <div className="font-mono text-xs text-[#ffffff]" dir="ltr">{op.moves}</div>
            </div>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => setRouletteIdx(Math.floor(Math.random() * ROULETTE_OPENINGS.length))} className="px-4 py-2 rounded-lg chess-btn-primary text-xs font-extrabold cursor-pointer">{isAr ? 'تدوير الروليت' : 'Spin Opening'}</button>
              {onAnalyzePgn && <button type="button" onClick={() => onAnalyzePgn(op.moves)} className="px-4 py-2 rounded-lg chess-btn-secondary text-xs font-bold cursor-pointer">{isAr ? 'تحليل الافتتاح' : 'Analyze'}</button>}
            </div>
          </div>
        );
      }

      case 36:
        return (
          <div className="space-y-3 text-center">
            <div className="text-xs font-mono text-[#f4f4f5]">SP #{fischer.index} · {fischer.backRank}</div>
            <div className="max-w-[260px] mx-auto"><MiniBoard fen={fischer.fen} theme={profile.preferences.boardTheme} /></div>
            <div className="flex justify-center gap-2">
              <button type="button" onClick={() => setFischer(generateChess960())} className="px-4 py-2 rounded-lg chess-btn-primary text-xs font-extrabold cursor-pointer">{isAr ? 'توليد وضعية 960 عشوائية' : 'Random 960 Setup'}</button>
              <button type="button" onClick={() => void doCopy('f960', fischer.fen)} className="px-3 py-2 rounded-lg chess-btn-secondary text-xs font-bold cursor-pointer">{copiedKey === 'f960' ? (isAr ? 'تم النسخ' : 'Copied') : 'Copy FEN'}</button>
            </div>
          </div>
        );

      case 37: {
        const header = `[Event "${hdrEvent}"]\n[Site "${hdrSite}"]\n[Date "${new Date().toISOString().slice(0, 10).replace(/-/g, '.')}"]\n[White "${hdrWhite}"]\n[Black "${hdrBlack}"]\n[Result "*"]`;
        return (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <input value={hdrEvent} onChange={(e) => setHdrEvent(e.target.value)} className="px-2.5 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
              <input value={hdrSite} onChange={(e) => setHdrSite(e.target.value)} className="px-2.5 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
              <input value={hdrWhite} onChange={(e) => setHdrWhite(e.target.value)} className="px-2.5 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
              <input value={hdrBlack} onChange={(e) => setHdrBlack(e.target.value)} className="px-2.5 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />
            </div>
            <pre className="p-3 rounded bg-[#09090d] text-[11px] font-mono text-[#f4f4f5] overflow-x-auto" dir="ltr">{header}</pre>
            <button type="button" onClick={() => void doCopy('hdr', header)} className="px-3 py-2 rounded chess-btn-primary text-xs font-extrabold cursor-pointer">{copiedKey === 'hdr' ? (isAr ? 'تم النسخ!' : 'Copied!') : isAr ? 'نسخ الترويسة' : 'Copy Header'}</button>
          </div>
        );
      }

      case 38:
      case 39:
      case 40: {
        const text =
          activeId === 38
            ? `⚔️ ${hdrEvent}\n${hdrWhite} (الأبيض) vs ${hdrBlack} (الأسود)\nالنتيجة: ___ - ___`
            : activeId === 39
            ? `🔴 LIVE | ${tickerTitle} | ArabChess Arena`
            : isAr
            ? 'ميثاق اللعب النظيف:\n1. يمنع استخدام أي محرك أو مساعدة خارجية أثناء اللعب.\n2. احترام الخصم في الفوز والخسارة.\n3. إكمال المباراة بروح رياضية.'
            : 'Club Fair-Play Pledge:\n1. Zero engine or external assistance during play.\n2. Respect opponents in victory and defeat.\n3. Complete games with sportsmanship.';
        return (
          <div className="space-y-2.5">
            {activeId === 39 && <input value={tickerTitle} onChange={(e) => setTickerTitle(e.target.value)} className="w-full px-3 py-2 rounded bg-[#09090d] border border-white/10 text-xs text-white" />}
            <pre className="p-3 rounded bg-[#09090d] text-xs text-white whitespace-pre-wrap leading-relaxed">{text}</pre>
            <button type="button" onClick={() => void doCopy(`t${activeId}`, text)} className="px-3 py-2 rounded chess-btn-primary text-xs font-extrabold cursor-pointer">{copiedKey === `t${activeId}` ? (isAr ? 'تم النسخ!' : 'Copied!') : isAr ? 'نسخ النص جاهزاً' : 'Copy Text'}</button>
          </div>
        );
      }

      case 41:
        return (
          <div className="flex flex-wrap gap-2">
            {(['2d', '3d'] as const).map((st) => (
              <button key={st} type="button" onClick={() => onUpdateProfile?.((p) => ({ ...p, preferences: { ...p.preferences, pieceStyle: st } }))} className={`flex-1 py-3 rounded-xl border text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer ${(profile.preferences.pieceStyle || '2d') === st ? 'bg-[#1baca6]/20 border-[#1baca6] text-[#5eead4]' : 'bg-[#09090d] border-white/10 text-[#a1a1aa]'}`}>
                <Box className="w-4 h-4" />
                <span>{st === '3d' ? (isAr ? 'قطع ثلاثية الأبعاد 3D' : '3D Sculpted') : isAr ? 'قطع كلاسيكية 2D' : 'Classic 2D'}</span>
              </button>
            ))}
          </div>
        );

      case 42:
        return (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {([
              { id: 'green', ar: 'أخضر كلاسيكي', en: 'Green', l: '#ebecd0', d: '#739552' },
              { id: 'wood', ar: 'خشب فاخر', en: 'Wood', l: '#e7cfa8', d: '#a6764b' },
              { id: 'slate', ar: 'رمادي ثلجي', en: 'Slate', l: '#dee3e6', d: '#6b889c' },
              { id: 'vice', ar: 'فايس نيون', en: 'Vice', l: '#f6e7f4', d: '#6c467e' },
              { id: 'marble', ar: 'رخام ملكي', en: 'Marble', l: '#f2f1ed', d: '#5e6368' },
              { id: 'emerald', ar: 'زمرد فاخر', en: 'Emerald', l: '#e5f2ea', d: '#2d7a5f' },
            ] as Array<{ id: BoardTheme; ar: string; en: string; l: string; d: string }>).map((t) => (
              <button key={t.id} type="button" onClick={() => onUpdateProfile?.((p) => ({ ...p, preferences: { ...p.preferences, boardTheme: t.id } }))} className={`p-2.5 rounded-lg border flex items-center gap-2 text-xs font-bold cursor-pointer ${profile.preferences.boardTheme === t.id ? 'border-[#e4e4e7] bg-[#121218] text-white' : 'border-white/10 bg-[#09090d] text-[#a1a1aa]'}`}>
                <span className="w-5 h-5 rounded-sm grid grid-cols-2 overflow-hidden shrink-0"><span style={{ backgroundColor: t.l }} /><span style={{ backgroundColor: t.d }} /><span style={{ backgroundColor: t.d }} /><span style={{ backgroundColor: t.l }} /></span>
                <span>{isAr ? t.ar : t.en}</span>
              </button>
            ))}
          </div>
        );

      case 43:
        return (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {([
              { id: 'wood', ar: 'خشب', en: 'Wood' },
              { id: 'glass', ar: 'كريستال', en: 'Glass' },
              { id: 'marble', ar: 'رخام', en: 'Marble' },
              { id: 'arcade', ar: 'آركيد', en: 'Arcade' },
            ] as Array<{ id: SoundPack; ar: string; en: string }>).map((pk) => (
              <button key={pk.id} type="button" onClick={() => { setSoundPack(pk.id); previewSoundPack(pk.id); onUpdateProfile?.((p) => ({ ...p, preferences: { ...p.preferences, soundPack: pk.id, soundEnabled: true } })); }} className={`py-3 rounded-lg border text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${(profile.preferences.soundPack || 'wood') === pk.id ? 'bg-[#e4e4e7]/20 border-[#e4e4e7] text-[#ffffff]' : 'bg-[#09090d] border-white/10 text-[#a1a1aa]'}`}>
                <Volume2 className="w-3.5 h-3.5" />
                <span>{isAr ? pk.ar : pk.en}</span>
              </button>
            ))}
          </div>
        );

      case 44:
      case 45:
      case 46: {
        const key = activeId === 44 ? 'showCoords' : activeId === 45 ? 'showEvalBar' : 'soundEnabled';
        const on = profile.preferences[key];
        return (
          <button type="button" onClick={() => onUpdateProfile?.((p) => ({ ...p, preferences: { ...p.preferences, [key]: !p.preferences[key] } }))} className={`w-full py-4 rounded-xl border text-sm font-extrabold cursor-pointer ${on ? 'bg-[#e4e4e7]/20 border-[#e4e4e7] text-[#f4f4f5]' : 'bg-[#09090d] border-white/15 text-[#a1a1aa]'}`}>
            {on ? (isAr ? 'مفعّل حالياً — اضغط للإيقاف' : 'Currently ON — Click to Disable') : isAr ? 'مغلق حالياً — اضغط للتفعيل' : 'Currently OFF — Click to Enable'}
          </button>
        );
      }

      case 47:
        return (
          <button type="button" onClick={() => onAnalyzePgn?.('')} className="w-full py-4 rounded-xl chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer">
            <BarChart3 className="w-5 h-5" />
            <span>{isAr ? 'افتح تحليل ومراجعة المباريات (مجاني 100%)' : 'Open Free Game Review & Analysis'}</span>
          </button>
        );

      case 48:
        return (
          <button type="button" onClick={() => downloadTextFile(`arabchess-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify({ profile, vault: saved }, null, 2), 'application/json')} className="w-full py-4 rounded-xl chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer">
            <Download className="w-5 h-5" />
            <span>{isAr ? 'تحميل نسخة احتياطية كاملة (JSON)' : 'Download Full Backup JSON'}</span>
          </button>
        );

      case 49:
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {[
              { k: 'Ctrl / Cmd + K', d: isAr ? 'البحث والانتقال السريع' : 'Quick Jump Palette' },
              { k: 'Z', d: isAr ? 'وضع التركيز (Zen Mode)' : 'Toggle Zen Mode' },
              { k: '← / →', d: isAr ? 'التنقل بين الشرائح/النقلات' : 'Prev / Next Slide or Move' },
              { k: 'Esc', d: isAr ? 'إغلاق النوافذ أو الخروج من التركيز' : 'Close modals / Exit Zen' },
            ].map((sc) => (
              <div key={sc.k} className="p-3 rounded-lg bg-[#09090d] flex items-center justify-between gap-2">
                <span className="text-[#e4e4e7] font-bold">{sc.d}</span>
                <kbd className="px-2 py-0.5 rounded bg-[#121218] font-mono text-[#f4f4f5] flex items-center gap-1"><Keyboard className="w-3 h-3" />{sc.k}</kbd>
              </div>
            ))}
          </div>
        );

      case 50:
        return (
          <button type="button" onClick={() => onUpdateProfile?.((p) => ({ ...p, preferences: { ...p.preferences, lang: p.preferences.lang === 'ar' ? 'en' : 'ar' } }))} className="w-full py-4 rounded-xl chess-btn-primary text-sm font-extrabold flex items-center justify-center gap-2 cursor-pointer">
            <Globe className="w-5 h-5" />
            <span>{isAr ? 'تبديل فوري إلى الإنجليزية (LTR)' : 'Switch Instantly to Arabic (RTL)'}</span>
          </button>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-gradient-to-l from-[#1e312e] via-[#0d0d12] to-[#302819] border border-[#f4f4f5]/40 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#f4f4f5]" />
            <span>{isAr ? 'خزينة الـ 50 ميزة أسطورية التفاعلية' : '50 Legendary Interactive Features Vault'}</span>
          </h2>
          <p className="text-xs text-[#a1a1aa] mt-0.5">
            {isAr
              ? 'جميع الميزات الـ 50 تعمل فعلياً داخل المتصفح — حاسبات، تدريبات، أدوات بطولات، وتخصيص فوري للموقع.'
              : 'All 50 features are live interactive tools — calculators, drills, mindset planners, club utils & site controls.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveId(1 + Math.floor(Math.random() * 50))}
          className="px-3 py-2 rounded-lg bg-[#121218] hover:bg-[#16161c] text-xs font-extrabold text-[#f4f4f5] flex items-center gap-1.5 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{isAr ? 'ميزة عشوائية' : 'Surprise Me'}</span>
        </button>
      </div>

      {/* Active Tool Workbench */}
      <div className="bg-[#0d0d12] rounded-xl p-4 sm:p-5 border border-[#e4e4e7]/40 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div>
            <div className="text-[11px] font-mono font-extrabold text-[#f4f4f5]">
              #{String(activeMeta.id).padStart(2, '0')} / 50
            </div>
            <h3 className="text-base sm:text-lg font-extrabold text-white">
              {isAr ? activeMeta.titleAr : activeMeta.titleEn}
            </h3>
            <p className="text-xs text-[#a1a1aa]">{isAr ? activeMeta.descAr : activeMeta.descEn}</p>
          </div>
        </div>
        {renderToolBody()}
      </div>

      {/* Category Filter + Search */}
      <div className="flex flex-wrap gap-2">
        {MEGA_CATEGORIES.map((c) => {
          const active = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer whitespace-nowrap ${
                active ? 'bg-[#16161c] text-white border-[#e4e4e7]' : 'bg-[#0d0d12] text-[#a1a1aa] border-white/10 hover:text-white'
              }`}
            >
              {isAr ? c.labelAr : c.labelEn}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <Search className="w-4 h-4 text-[#71717a] absolute top-1/2 -translate-y-1/2 start-3" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={isAr ? 'ابحث في الـ 50 ميزة أسطورية...' : 'Search all 50 legendary features...'}
          className="w-full ps-9 pe-9 py-2.5 rounded-lg bg-[#0d0d12] border border-white/10 text-xs sm:text-sm text-white placeholder-[#71717a] focus:outline-none focus:border-[#e4e4e7]"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} className="absolute top-1/2 -translate-y-1/2 end-2.5 text-[#71717a] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Grid of all 50 features */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {filtered.map((f) => {
          const active = f.id === activeId;
          const catColor = MEGA_CATEGORIES.find((c) => c.id === f.category)?.accent || '#e4e4e7';
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setActiveId(f.id)}
              className={`text-start p-3 rounded-xl border transition-colors cursor-pointer space-y-1 ${
                active ? 'bg-[#121218] border-[#e4e4e7]' : 'bg-[#0d0d12] border-white/8 hover:border-white/25'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-extrabold tabular-nums" style={{ color: catColor }}>
                  #{String(f.id).padStart(2, '0')}
                </span>
                {active && <span className="text-[10px] font-bold text-[#e4e4e7]">{isAr ? 'مفتوح الآن' : 'Active'}</span>}
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-white">{isAr ? f.titleAr : f.titleEn}</div>
              <div className="text-[11px] text-[#a1a1aa] leading-snug">{isAr ? f.descAr : f.descEn}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
