import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  ChevronLeft,
  ChevronRight,
  SkipBack,
  SkipForward,
  Play,
  Link2,
  Check,
  Download,
  Sparkles,
  FileText,
  Film,
  FlaskConical,
  RotateCcw,
  Undo2,
  ArrowLeftRight,
  Loader2,
  MessageSquareText,
} from 'lucide-react';
import {
  BoardArrow,
  EngineEvalResult,
  GameReviewSummary,
  Language,
  MoveClassification,
  UserProfile,
} from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { EvalGraph } from './EvalGraph';
import { CLASSIFICATION_META, MoveBadge } from './MoveBadge';
import { FigurineMove } from './FigurineMove';
import { HighlightVideoModal } from './HighlightVideoModal';
import { detectOpening } from '../data/openings';
import {
  analyzeFullGamePgn,
  classifyMove,
  stockfishService,
  uciLineToSan,
} from '../engine/stockfishService';
import { generateInstantCommentary } from '../engine/commentator';
import { getKnownAvatarForPlayerName, parsePgnMetadata } from '../utils/pgnAnnotations';
import { isMobileDevice } from '../utils/device';
import {
  playCaptureSound,
  playCastleSound,
  playCheckSound,
  playMoveSound,
  playPromoteSound,
  unlockAudio,
} from '../utils/sound';
import {
  buildJsonExport,
  buildShareableAnalysisUrl,
  buildTxtTranscript,
  copyToClipboard,
  downloadTextFile,
} from '../utils/export';

const LEGALS_MATE_PGN =
  '1. e4 e5 2. Nf3 d6 3. Bc4 Bg4 4. Nc3 g6 5. Nxe5 Bxd1 6. Bxf7+ Ke7 7. Nd5# 1-0';
const OPERA_GAME_PGN =
  '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0';

const SAMPLE_PGN = LEGALS_MATE_PGN;

const SUMMARY_BADGES: MoveClassification[] = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

const STARTING_FEN = new Chess().fen();

interface FreeMoveEntry {
  ply: number;
  moveNumber: number;
  color: 'w' | 'b';
  san: string;
  uci: string;
  from: string;
  to: string;
  fenBefore: string;
  fenAfter: string;
  classification?: MoveClassification;
  evalCp: number;
  mateIn: number | null;
  bestMoveSan?: string;
  commentAr?: string;
  commentEn?: string;
  coachAr?: string;
  coachEn?: string;
}

function formatScore(cp: number, mate: number | null): string {
  if (mate !== null) return mate > 0 ? `+M${Math.abs(mate)}` : `-M${Math.abs(mate)}`;
  const val = cp / 100;
  return `${val > 0 ? '+' : ''}${val.toFixed(1)}`;
}

const SAC_VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

function detectQuickSacrifice(
  fenAfter: string,
  piece: string,
  to: string,
  color: 'w' | 'b',
  captured?: string
): boolean {
  try {
    if (!['q', 'r', 'b', 'n'].includes(piece)) return false;
    const pos = new Chess(fenAfter);
    const enemy = color === 'w' ? 'b' : 'w';
    const attacked = pos.isAttacked(to as never, enemy);
    if (!attacked) return false;
    const defended = pos.isAttacked(to as never, color);
    if (!captured) return true;
    if (SAC_VAL[piece] > SAC_VAL[captured]) return true;
    if (!defended && SAC_VAL[piece] >= SAC_VAL[captured]) return true;
    return false;
  } catch {
    return false;
  }
}

interface ReviewViewProps {
  initialPgn: string;
  profile: UserProfile;
  lang: Language;
}

export const ReviewView: React.FC<ReviewViewProps> = ({ initialPgn, profile, lang }) => {
  const isAr = lang === 'ar';
  const [mode, setMode] = useState<'review' | 'free'>('review');
  const [pgnInput, setPgnInput] = useState(initialPgn?.trim() || SAMPLE_PGN);
  const [review, setReview] = useState<GameReviewSummary | null>(null);
  const [activePly, setActivePly] = useState(0);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [followUpFen, setFollowUpFen] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const [engineStatus, setEngineStatus] = useState(stockfishService.getStatus());

  // Free Analysis interactive state
  const [freeBaseFen, setFreeBaseFen] = useState<string>(STARTING_FEN);
  const [freeMoves, setFreeMoves] = useState<FreeMoveEntry[]>([]);
  const [freeIndex, setFreeIndex] = useState<number>(0); // 0 = base position, 1..n = after freeMoves[i-1]
  const [freeEval, setFreeEval] = useState<EngineEvalResult | null>(null);
  const [freeEvaluating, setFreeEvaluating] = useState(false);
  const [fenInput, setFenInput] = useState('');
  const [fenError, setFenError] = useState<string | null>(null);
  const freeReqRef = useRef(0);
  const lastFreeEvalRef = useRef<EngineEvalResult | null>(null);

  useEffect(() => {
    return stockfishService.subscribe(setEngineStatus);
  }, []);

  const freeCurrentFen = freeIndex > 0 ? freeMoves[freeIndex - 1].fenAfter : freeBaseFen;
  const freeCurrentMove = freeIndex > 0 ? freeMoves[freeIndex - 1] : null;

  // Evaluate active position in Free Analysis mode using Stockfish 19 NNUE
  const runFreeEval = useCallback(async (targetFen: string, classifyTarget?: { index: number; fenBefore: string; prevEval: EngineEvalResult | null; movedColor: 'w' | 'b'; uci: string; san: string; piece: string; to: string; captured?: string; sansHistory: string[] }) => {
    const reqId = ++freeReqRef.current;
    setFreeEvaluating(true);
    try {
      const mobile = isMobileDevice();
      const res = await stockfishService.evaluate(
        targetFen,
        mobile ? 8 : 13,
        mobile ? 220 : 480
      );
      if (freeReqRef.current !== reqId) return;
      setFreeEval(res);
      lastFreeEvalRef.current = res;

      if (classifyTarget) {
        const prev = classifyTarget.prevEval;
        const opening = detectOpening(classifyTarget.sansHistory);
        const isBook = !!opening && classifyTarget.sansHistory.length <= opening.moves.length;
        const bestUciBefore = prev?.bestMoveUci ?? null;
        const secondLine = prev?.lines?.find((l) => l.multipv === 2);
        const secondBestCpBefore = secondLine?.cp ?? null;
        const secondBestMateBefore = secondLine?.mate ?? null;
        const isSac = detectQuickSacrifice(
          targetFen,
          classifyTarget.piece,
          classifyTarget.to,
          classifyTarget.movedColor,
          classifyTarget.captured
        );

        const sameEngine = Boolean(prev && prev.source === res.source);
        const classified = sameEngine && prev
          ? classifyMove(
              prev.cp,
              res.cp,
              classifyTarget.movedColor,
              classifyTarget.uci,
              bestUciBefore,
              isBook,
              isSac,
              prev.mate,
              res.mate,
              secondBestCpBefore,
              false,
              prev.wdl,
              res.wdl,
              secondBestMateBefore
            )
          : { classification: (isBook ? 'book' : 'good') as MoveClassification, cpLoss: 0, winProbLossPct: 0 };

        const bestMoveSan =
          prev && bestUciBefore
            ? uciLineToSan(classifyTarget.fenBefore, [bestUciBefore])[0]
            : undefined;

        const nlg = generateInstantCommentary({
          fenBefore: classifyTarget.fenBefore,
          fenAfter: targetFen,
          san: classifyTarget.san,
          piece: classifyTarget.piece,
          captured: classifyTarget.captured,
          color: classifyTarget.movedColor,
          evalBeforeCp: prev?.cp ?? 0,
          evalAfterCp: res.cp,
          mateIn: res.mate,
          classification: classified.classification,
          bestMoveSan,
          openingNameAr: opening?.nameAr,
          openingNameEn: opening?.nameEn,
          moveNumber: Math.ceil((classifyTarget.index + 1) / 2),
          style: profile.preferences.commentaryStyle,
        });

        setFreeMoves((prevList) =>
          prevList.map((m, idx) =>
            idx === classifyTarget.index
              ? {
                  ...m,
                  classification: classified.classification,
                  evalCp: res.cp,
                  mateIn: res.mate,
                  bestMoveSan: bestMoveSan || m.bestMoveSan,
                  commentAr: nlg.textAr,
                  commentEn: nlg.textEn,
                  coachAr: nlg.coachAr,
                  coachEn: nlg.coachEn,
                }
              : m
          )
        );
      }
    } catch {
      // Keep last eval on cancel/error
    } finally {
      if (freeReqRef.current === reqId) {
        setFreeEvaluating(false);
      }
    }
  }, [profile.preferences.commentaryStyle]);

  // Re-evaluate automatically when switching into free mode or navigating history
  const prevFreeFenRef = useRef<string>('');
  useEffect(() => {
    if (mode !== 'free') return;
    if (prevFreeFenRef.current === freeCurrentFen && freeEval) return;
    prevFreeFenRef.current = freeCurrentFen;
    void runFreeEval(freeCurrentFen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, freeCurrentFen]);

  const runAnalysis = async (pgn: string) => {
    const trimmed = pgn.trim();
    if (!trimmed) return;
    setError(null);
    setFollowUpFen(null);
    try {
      const test = new Chess();
      test.loadPgn(trimmed);
      if (test.history().length === 0) {
        setError(isAr ? 'نص PGN لا يحتوي على أي نقلات صالحة.' : 'PGN contains no valid moves.');
        return;
      }
    } catch {
      setError(isAr ? 'صيغة PGN غير صحيحة. يرجى التحقق منها.' : 'Invalid PGN format. Please check and retry.');
      return;
    }

    setMode('review');
    setAnalyzing(true);
    setActivePly(0);
    setProgress({ current: 0, total: 1 });
    try {
      const result = await analyzeFullGamePgn(trimmed, (current, total) => {
        setProgress({ current, total });
      });
      setReview(result);
      setActivePly(result.moves.length > 0 ? 1 : 0);
      setShowImport(false);
    } catch {
      setError(isAr ? 'تعذر إكمال التحليل.' : 'Unable to complete game review.');
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (initialPgn?.trim()) {
      setPgnInput(initialPgn.trim());
      void runAnalysis(initialPgn.trim());
    } else if (!review) {
      void runAnalysis(SAMPLE_PGN);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPgn]);

  const currentReviewMove = review && activePly > 0 ? review.moves[activePly - 1] : null;
  const reviewDisplayedFen = followUpFen
    ? followUpFen
    : currentReviewMove
    ? currentReviewMove.fenAfter
    : STARTING_FEN;

  const displayedFen = mode === 'free' ? freeCurrentFen : reviewDisplayedFen;

  // Handle ANY piece move directly on the board (auto-branches into Free Analysis from review mode!)
  const handleBoardMove = (from: string, to: string, promotion?: string): boolean => {
    unlockAudio();
    const baseFen = mode === 'free' ? freeCurrentFen : reviewDisplayedFen;
    const prevEval =
      mode === 'free'
        ? lastFreeEvalRef.current || freeEval
        : currentReviewMove
        ? {
            cp: currentReviewMove.evalCp,
            mate: currentReviewMove.mateIn,
            bestMoveUci: currentReviewMove.bestMoveUci || null,
            pv: [],
            depth: 12,
            source: 'stockfish' as const,
          }
        : null;

    const chess = new Chess(baseFen);
    let applied;
    try {
      applied = chess.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!applied) return false;

    const fenAfter = chess.fen();
    if (applied.promotion) playPromoteSound();
    else if (applied.san === 'O-O' || applied.san === 'O-O-O') playCastleSound();
    else if (chess.isCheck()) playCheckSound();
    else if (applied.captured) playCaptureSound();
    else playMoveSound();

    const baseHistory =
      mode === 'free' ? freeMoves.slice(0, freeIndex) : [];
    const nextPly = baseHistory.length + 1;
    const nextEntry: FreeMoveEntry = {
      ply: nextPly,
      moveNumber: Math.ceil(nextPly / 2),
      color: applied.color,
      san: applied.san,
      uci: `${applied.from}${applied.to}${applied.promotion || ''}`,
      from: applied.from,
      to: applied.to,
      fenBefore: baseFen,
      fenAfter,
      evalCp: prevEval?.cp ?? 0,
      mateIn: prevEval?.mate ?? null,
      commentAr: isAr ? `جارٍ تقييم النقلة ${applied.san} بمحرك Stockfish 19 Lite...` : `Evaluating ${applied.san} with Stockfish 19 Lite...`,
      commentEn: `Evaluating ${applied.san} with Stockfish 19 Lite...`,
    };

    const nextList = [...baseHistory, nextEntry];
    const targetIdx = nextList.length - 1;
    const sansHistory = nextList.map((m) => m.san);

    setFollowUpFen(null);
    if (mode !== 'free') {
      setFreeBaseFen(baseFen);
      setMode('free');
    }
    setFreeMoves(nextList);
    setFreeIndex(nextList.length);
    prevFreeFenRef.current = fenAfter;
    lastFreeEvalRef.current = prevEval;

    void runFreeEval(fenAfter, {
      index: targetIdx,
      fenBefore: baseFen,
      prevEval,
      movedColor: applied.color,
      uci: nextEntry.uci,
      san: applied.san,
      piece: applied.piece,
      to: applied.to,
      captured: applied.captured,
      sansHistory,
    });

    return true;
  };

  const handleLoadCustomFenOrPgn = () => {
    const raw = fenInput.trim();
    if (!raw) return;
    setFenError(null);
    // Try FEN first
    try {
      const c = new Chess(raw);
      setFreeBaseFen(c.fen());
      setFreeMoves([]);
      setFreeIndex(0);
      prevFreeFenRef.current = '';
      lastFreeEvalRef.current = null;
      setFreeEval(null);
      setMode('free');
      setFenInput('');
      return;
    } catch {
      // Not a FEN, try PGN
    }
    try {
      const c = new Chess();
      c.loadPgn(raw);
      if (c.history().length === 0) throw new Error('empty');
      setPgnInput(raw);
      void runAnalysis(raw);
      setFenInput('');
    } catch {
      setFenError(
        isAr
          ? 'النص المدخل ليس FEN أو PGN صالحاً.'
          : 'Input is not a valid FEN or PGN.'
      );
    }
  };

  const handlePlayLineMove = (uciMove: string) => {
    if (!uciMove || uciMove.length < 4) return;
    handleBoardMove(
      uciMove.slice(0, 2),
      uciMove.slice(2, 4),
      uciMove.length > 4 ? uciMove[4] : undefined
    );
  };

  const enterFreeFromCurrent = () => {
    if (mode === 'free') return;
    setFollowUpFen(null);
    setFreeBaseFen(reviewDisplayedFen);
    setFreeMoves([]);
    setFreeIndex(0);
    prevFreeFenRef.current = '';
    lastFreeEvalRef.current = null;
    setFreeEval(null);
    setMode('free');
  };

  const arrows: BoardArrow[] = useMemo(() => {
    if (mode === 'free') {
      const best = freeEval?.bestMoveUci;
      if (best && best.length >= 4) {
        return [{ from: best.slice(0, 2), to: best.slice(2, 4), color: '#e4e4e7' }];
      }
      return [];
    }
    if (!currentReviewMove || followUpFen) return [];
    const list: BoardArrow[] = [];
    if (currentReviewMove.bestMoveUci && currentReviewMove.bestMoveUci !== currentReviewMove.uci) {
      list.push({
        from: currentReviewMove.bestMoveUci.slice(0, 2),
        to: currentReviewMove.bestMoveUci.slice(2, 4),
        color: '#e4e4e7',
      });
    }
    return list;
  }, [mode, freeEval, currentReviewMove, followUpFen]);

  const handleShowFollowUp = async () => {
    if (!currentReviewMove || !currentReviewMove.pvLine?.length) return;
    const sim = new Chess(currentReviewMove.fenBefore);
    for (let i = 0; i < Math.min(4, currentReviewMove.pvLine.length); i++) {
      try {
        sim.move(currentReviewMove.pvLine[i]);
      } catch {
        break;
      }
      setFollowUpFen(sim.fen());
      await new Promise((r) => setTimeout(r, 650));
    }
    setTimeout(() => setFollowUpFen(null), 900);
  };

  const handleCopyShareLink = async () => {
    const ok = await copyToClipboard(buildShareableAnalysisUrl(pgnInput));
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }
  };

  const pgnMeta = useMemo(() => parsePgnMetadata(pgnInput), [pgnInput]);

  const movePairs = useMemo(() => {
    if (!review) return [];
    const out: Array<{ num: number; w?: (typeof review.moves)[number]; b?: (typeof review.moves)[number] }> = [];
    for (let i = 0; i < review.moves.length; i += 2) {
      out.push({
        num: Math.floor(i / 2) + 1,
        w: review.moves[i],
        b: review.moves[i + 1],
      });
    }
    return out;
  }, [review]);

  const topLines = useMemo(() => {
    if (mode !== 'free' || !freeEval) return [];
    const rawLines =
      freeEval.lines && freeEval.lines.length > 0
        ? freeEval.lines
        : freeEval.pv.length > 0
        ? [{ multipv: 1, cp: freeEval.cp, mate: freeEval.mate, wdl: freeEval.wdl, pv: freeEval.pv }]
        : [];
    return rawLines.slice(0, 3).map((line) => ({
      ...line,
      sans: uciLineToSan(freeCurrentFen, line.pv.slice(0, 6)),
      firstUci: line.pv[0] || '',
    }));
  }, [mode, freeEval, freeCurrentFen]);

  const activeEvalCp =
    mode === 'free'
      ? freeEval?.cp ?? freeCurrentMove?.evalCp ?? 0
      : currentReviewMove?.evalCp ?? 0;
  const activeMateIn =
    mode === 'free'
      ? freeEval?.mate ?? freeCurrentMove?.mateIn ?? null
      : currentReviewMove?.mateIn ?? null;

  return (
    <div className="w-full max-w-[1260px] mx-auto px-3 sm:px-5 py-4 pb-24 lg:pb-8 space-y-4">
      {/* Header + Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-white flex flex-wrap items-center gap-2">
            {mode === 'free' ? (
              <FlaskConical className="w-5 h-5 text-[#1baca6]" />
            ) : (
              <Sparkles className="w-5 h-5 text-[#26c2a3]" />
            )}
            <span>
              {mode === 'free'
                ? isAr
                  ? 'لوح التحليل الحر (حرّك أي قطعة)'
                  : 'Free Analysis Board'
                : isAr
                ? 'مراجعة المباراة 2.0'
                : 'Game Review 2.0'}
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#121218] border border-white/10 text-[#a1a1aa]">
              {engineStatus === 'ready'
                ? `${stockfishService.getEngineName()} · ${isAr ? 'معايير Chess.com' : 'Chess.com Rules'}`
                : engineStatus === 'loading'
                ? isAr
                  ? 'جارٍ تحميل Stockfish 19 Lite...'
                  : 'Loading Stockfish 19 Lite...'
                : isAr
                ? 'محرك احتياطي · معايير Chess.com'
                : 'Fallback Engine · Chess.com Rules'}
            </span>
          </h1>
          <p className="text-xs text-[#a1a1aa]">
            {mode === 'free'
              ? isAr
                ? 'حرّك أي قطعة لتجربة التفرعات — يقيس Stockfish 19 Lite التقييم وأفضل 3 خطوط وتصنيف كل نقلة فوراً.'
                : 'Move any piece freely to test lines—Stockfish 19 Lite calculates live eval, top 3 lines, and move badges.'
              : review
              ? isAr
                ? `${review.openingAr} · يمكنك سحب أي قطعة على الرقعة للدخول في التحليل الحر فوراً.`
                : `${review.openingEn} · Move any piece on the board anytime to branch into Free Analysis.`
              : isAr
              ? 'تحليل مجاني غير محدود بالمحرك لنقلة بنقلة.'
              : 'Unlimited move-by-move engine evaluation and accuracy breakdown.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Primary Mode Switch */}
          <div className="flex items-center p-1 bg-[#09090d] rounded-lg border border-white/10">
            <button
              type="button"
              onClick={() => setMode('review')}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'review'
                  ? 'bg-[#e4e4e7] text-[#09090b]'
                  : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'مراجعة المباراة' : 'Game Review'}</span>
            </button>
            <button
              type="button"
              onClick={enterFreeFromCurrent}
              className={`px-3 py-1.5 rounded-md text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
                mode === 'free'
                  ? 'bg-[#1baca6] text-white'
                  : 'text-[#a1a1aa] hover:text-white'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>{isAr ? 'تحليل حر' : 'Free Analysis'}</span>
            </button>
          </div>

          {mode === 'review' && (
            <>
              <button
                type="button"
                onClick={() => setShowVideoModal(true)}
                disabled={!review || analyzing}
                className="px-3 py-2 rounded-md bg-[#1baca6] hover:bg-[#199e99] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <Film className="w-3.5 h-3.5" />
                <span>{isAr ? 'فيديو فانك' : 'Phonk Video'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowImport((s) => !s)}
                className="px-3 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isAr ? 'استيراد PGN' : 'Import PGN'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyShareLink()}
                className="px-3 py-2 rounded-md chess-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
                <span>
                  {copiedLink
                    ? isAr ? 'تم النسخ!' : 'Copied!'
                    : isAr ? 'نسخ رابط' : 'Copy Link'}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Quick Showcase Games (in review mode) */}
      {mode === 'review' && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPgnInput(LEGALS_MATE_PGN);
              void runAnalysis(LEGALS_MATE_PGN);
            }}
            className="px-3 py-1.5 rounded-md bg-[#1baca6]/15 hover:bg-[#1baca6]/25 border border-[#1baca6]/40 text-[#5ce1db] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MoveBadge classification="brilliant" size="xs" showTooltip={false} />
            <span>{isAr ? 'مات ليغال (2× برلينت)' : "Legal's Mate (2× !!)"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setPgnInput(OPERA_GAME_PGN);
              void runAnalysis(OPERA_GAME_PGN);
            }}
            className="px-3 py-1.5 rounded-md bg-[#1baca6]/15 hover:bg-[#1baca6]/25 border border-[#1baca6]/40 text-[#5ce1db] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <MoveBadge classification="brilliant" size="xs" showTooltip={false} />
            <span>{isAr ? 'مباراة الأوبرا (Qb8+!!)' : 'Opera Game (Qb8+!!)'}</span>
          </button>
        </div>
      )}

      {showImport && mode === 'review' && (
        <div className="bg-[#0d0d12] rounded-lg p-3.5 border border-white/10 space-y-2">
          <textarea
            value={pgnInput}
            onChange={(e) => setPgnInput(e.target.value)}
            rows={3}
            dir="ltr"
            placeholder="1. e4 e5 2. Nf3 Nc6 ..."
            className="w-full bg-[#09090d] border border-white/10 rounded-md p-2.5 text-xs font-mono text-[#e4e4e7]"
          />
          {error && <p className="text-xs text-[#e06356]">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => void runAnalysis(pgnInput)}
              disabled={analyzing}
              className="px-4 py-2 rounded-md chess-btn-primary text-xs font-bold cursor-pointer"
            >
              {isAr ? 'تحليل المباراة الآن' : 'Analyze PGN'}
            </button>
          </div>
        </div>
      )}

      {analyzing && (
        <div className="bg-[#0d0d12] rounded-lg p-4 border border-white/5 space-y-2">
          <div className="flex items-center justify-between text-sm font-bold text-white">
            <span>{isAr ? 'جارٍ فحص النقلات بالمحرك...' : 'Running engine review...'}</span>
            <span className="font-mono tabular-nums text-[#e4e4e7]">
              {progress.current} / {progress.total}
            </span>
          </div>
          <div className="w-full h-2.5 bg-[#16161c] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#e4e4e7] transition-all duration-150"
              style={{
                width: `${Math.round((progress.current / Math.max(1, progress.total)) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Interactive Board + Stepper */}
        <div className="lg:col-span-6 space-y-3 max-w-[600px] mx-auto w-full">
          <ChessBoard
            fen={displayedFen}
            flipped={flipped}
            theme={profile.preferences.boardTheme}
            pieceStyle={profile.preferences.pieceStyle || '2d'}
            showCoords={profile.preferences.showCoords}
            showEvalBar={true}
            evalCp={activeEvalCp}
            mateIn={activeMateIn}
            interactive={true}
            playerColor="both"
            lastMove={
              mode === 'free'
                ? freeCurrentMove
                  ? { from: freeCurrentMove.from, to: freeCurrentMove.to }
                  : null
                : currentReviewMove
                ? { from: currentReviewMove.from, to: currentReviewMove.to }
                : null
            }
            lastMoveBadge={
              mode === 'free'
                ? freeCurrentMove?.classification
                  ? { square: freeCurrentMove.to, classification: freeCurrentMove.classification }
                  : null
                : currentReviewMove?.classification
                ? { square: currentReviewMove.to, classification: currentReviewMove.classification }
                : null
            }
            arrows={arrows}
            onMove={handleBoardMove}
            lang={lang}
          />

          {/* Navigation Controls */}
          {mode === 'review' ? (
            <div className="grid grid-cols-5 gap-2" dir="ltr">
              <button
                type="button"
                onClick={() => {
                  setFollowUpFen(null);
                  setActivePly(0);
                }}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Start"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFollowUpFen(null);
                  setActivePly((p) => Math.max(0, p - 1));
                }}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Previous"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFollowUpFen(null);
                  setActivePly((p) => Math.min(review?.moves.length || 0, p + 1));
                }}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Next"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFollowUpFen(null);
                  setActivePly(review?.moves.length || 0);
                }}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="End"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Flip board"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2" dir="ltr">
              <button
                type="button"
                onClick={() => setFreeIndex(0)}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Start of variation"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFreeIndex((i) => Math.max(0, i - 1))}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Undo move"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setFreeIndex((i) => Math.min(freeMoves.length, i + 1))}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Forward move"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Flip board"
              >
                <ArrowLeftRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setFreeBaseFen(STARTING_FEN);
                  setFreeMoves([]);
                  setFreeIndex(0);
                  prevFreeFenRef.current = '';
                  lastFreeEvalRef.current = null;
                  setFreeEval(null);
                }}
                className="py-2.5 rounded-md chess-btn-secondary flex items-center justify-center cursor-pointer"
                aria-label="Reset to starting position"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="lg:col-span-6 space-y-3">
          {mode === 'free' ? (
            <>
              {/* Live Stockfish 19 MultiPV Lines Panel */}
              <div className="bg-[#0d0d12] rounded-lg p-3.5 border border-[#1baca6]/35 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="w-4 h-4 text-[#1baca6]" />
                    <span className="text-sm font-extrabold text-white">
                      {isAr ? 'أفضل 3 خطوط من المحرك' : 'Top 3 Engine Lines'}
                    </span>
                    {freeEvaluating && <Loader2 className="w-3.5 h-3.5 text-[#e4e4e7] animate-spin" />}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-extrabold px-2 py-0.5 rounded bg-[#09090d] text-[#e4e4e7] tabular-nums">
                      {formatScore(activeEvalCp, activeMateIn)}
                    </span>
                    {freeEval && (
                      <span className="text-[11px] font-mono text-[#a1a1aa]">
                        d{freeEval.depth}
                      </span>
                    )}
                  </div>
                </div>

                {topLines.length === 0 ? (
                  <p className="text-xs text-[#a1a1aa]">
                    {freeEvaluating
                      ? isAr ? 'جارٍ حساب أفضل التفرعات...' : 'Calculating top lines...'
                      : isAr ? 'حرّك أي قطعة لبدء التحليل الحي.' : 'Move any piece to start live evaluation.'}
                  </p>
                ) : (
                  <div className="space-y-1.5" dir="ltr">
                    {topLines.map((line) => (
                      <button
                        key={line.multipv}
                        type="button"
                        onClick={() => handlePlayLineMove(line.firstUci)}
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-[#09090d] hover:bg-[#121218] border border-white/5 text-left transition-colors cursor-pointer"
                      >
                        <span
                          className={`font-mono text-xs font-extrabold w-12 shrink-0 text-center py-0.5 rounded tabular-nums ${
                            line.mate !== null
                              ? line.mate > 0
                                ? 'bg-[#e4e4e7] text-[#09090b]'
                                : 'bg-[#ca3431] text-white'
                              : line.cp >= 0
                              ? 'bg-[#e4e4e7] text-[#09090d]'
                              : 'bg-[#16161c] text-[#f0efe9]'
                          }`}
                        >
                          {formatScore(line.cp, line.mate)}
                        </span>
                        <span className="text-xs font-mono text-[#e4e4e7] truncate">
                          {line.sans.join(' ')}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Written Coach Commentary for Tried Move */}
              <div
                className={`rounded-lg p-3.5 border space-y-2 transition-colors ${
                  freeCurrentMove?.classification === 'brilliant'
                    ? 'bg-[#173636] border-[#2ce0d9]/60'
                    : freeCurrentMove?.classification === 'blunder'
                    ? 'bg-[#361d1d] border-[#e0524f]/50'
                    : 'bg-[#0d0d12] border-white/5'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {freeCurrentMove?.classification ? (
                      <MoveBadge classification={freeCurrentMove.classification} size="md" />
                    ) : (
                      <MessageSquareText className="w-4 h-4 text-[#e4e4e7]" />
                    )}
                    <div className="text-sm font-extrabold text-white">
                      {freeCurrentMove ? (
                        <span className="inline-flex items-center gap-1.5" dir="ltr">
                          <span className="font-mono text-[#a1a1aa] text-xs">
                            {freeCurrentMove.moveNumber}.{freeCurrentMove.color === 'b' ? '..' : ''}
                          </span>
                          <FigurineMove san={freeCurrentMove.san} active size="md" />
                          {freeCurrentMove.classification && (
                            <span className="text-xs font-sans font-bold text-[#a1a1aa]">
                              · {isAr ? CLASSIFICATION_META[freeCurrentMove.classification].labelAr : CLASSIFICATION_META[freeCurrentMove.classification].labelEn}
                            </span>
                          )}
                        </span>
                      ) : isAr ? (
                        'التعليق الكتابي الفوري'
                      ) : (
                        'Instant Written Analysis'
                      )}
                    </div>
                  </div>
                  {review && (
                    <button
                      type="button"
                      onClick={() => setMode('review')}
                      className="text-xs font-bold text-[#26c2a3] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      {isAr ? 'العودة للمراجعة' : 'Back to Review'}
                    </button>
                  )}
                </div>

                <p className="text-sm text-[#f0efe9] leading-relaxed">
                  {freeCurrentMove
                    ? isAr
                      ? freeCurrentMove.commentAr
                      : freeCurrentMove.commentEn
                    : isAr
                    ? 'اسحب أو اضغط على أي قطعة لتجربة نقلتك. يمكنك أيضاً الضغط على أي خط من خطوط المحرك بالأعلى للعبها مباشرة!'
                    : 'Drag or click any piece to test variations. You can also click any engine line above to play it directly!'}
                </p>
                {freeCurrentMove && (freeCurrentMove.coachAr || freeCurrentMove.coachEn) && (
                  <p className="text-xs text-[#c4b078]">
                    {isAr ? freeCurrentMove.coachAr : freeCurrentMove.coachEn}
                  </p>
                )}
              </div>

              {/* Load Custom FEN / PGN */}
              <div className="bg-[#0d0d12] rounded-lg p-3.5 border border-white/5 space-y-2">
                <label className="text-xs font-bold text-[#a1a1aa]">
                  {isAr ? 'الصق وضعية FEN أو مباراة PGN للتحليل الحر' : 'Paste FEN or PGN to Analyze'}
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={fenInput}
                    onChange={(e) => setFenInput(e.target.value)}
                    dir="ltr"
                    placeholder="rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1"
                    className="flex-1 bg-[#09090d] border border-white/10 rounded-md px-2.5 py-2 text-xs font-mono text-[#e4e4e7] focus:outline-none focus:border-[#1baca6]"
                  />
                  <button
                    type="button"
                    onClick={handleLoadCustomFenOrPgn}
                    className="px-3.5 py-2 rounded-md chess-btn-primary text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'تحميل' : 'Load'}
                  </button>
                </div>
                {fenError && <p className="text-xs text-[#e06356]">{fenError}</p>}
              </div>

              {/* Variation Moves List */}
              <div className="bg-[#0d0d12] rounded-lg border border-white/5 overflow-hidden">
                <div className="px-3.5 py-2 border-b border-white/5 flex items-center justify-between">
                  <span className="text-sm font-extrabold text-white">
                    {isAr ? 'النقلات المجرّبة' : 'Tried Moves'}
                  </span>
                  <span className="text-xs text-[#a1a1aa] tabular-nums">
                    {freeMoves.length} {isAr ? 'نقلة' : 'plies'}
                  </span>
                </div>
                <div className="p-2.5 max-h-[180px] overflow-y-auto overscroll-contain flex flex-wrap gap-1.5" dir="ltr">
                  {freeMoves.length === 0 ? (
                    <span className="text-xs text-[#a1a1aa] py-3 px-1">
                      {isAr ? 'لم تُجرَّب أي نقلة بعد — حرّك أي قطعة!' : 'No moves tried yet—move any piece!'}
                    </span>
                  ) : (
                    freeMoves.map((m, idx) => (
                      <button
                        key={`${m.ply}-${m.uci}`}
                        type="button"
                        onClick={() => setFreeIndex(idx + 1)}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-bold cursor-pointer border ${
                          freeIndex === idx + 1
                            ? 'bg-[#22201b] border-[#1baca6] text-white'
                            : 'bg-[#09090d] border-white/5 text-[#d8d5cf] hover:bg-[#121218]'
                        }`}
                      >
                        <span className="font-mono text-[#8e8a84]">
                          {m.moveNumber}.{m.color === 'b' ? '..' : ''}
                        </span>
                        <FigurineMove san={m.san} active={freeIndex === idx + 1} />
                        {m.classification && <MoveBadge classification={m.classification} size="xs" showTooltip={false} />}
                      </button>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Accuracy & Estimated Elo Comparison */}
              {review && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-[#f2f1ed] text-[#09090d] rounded-lg p-3.5 flex items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">
                        {pgnMeta.white || (isAr ? 'الأبيض' : 'White')}
                      </div>
                      <div className="text-[10px] font-bold opacity-65">
                        {isAr ? 'دقة الأبيض' : 'White Accuracy'}
                      </div>
                      <div className="text-2xl font-mono font-extrabold tabular-nums">
                        {review.accuracyWhite}%
                      </div>
                    </div>
                    <div className="text-end tabular-nums shrink-0">
                      <div className="text-[11px] font-bold opacity-65">
                        {pgnMeta.whiteElo ? (isAr ? 'التصنيف' : 'Elo') : isAr ? 'المتوقع' : 'Est. Elo'}
                      </div>
                      <div className="text-base font-mono font-extrabold">
                        {pgnMeta.whiteElo || review.estimatedEloWhite}
                      </div>
                    </div>
                  </div>

                  <div className="bg-[#09090d] text-white rounded-lg p-3.5 border border-white/10 flex items-center justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate text-[#f0efe9]">
                        {pgnMeta.black || (isAr ? 'الأسود' : 'Black')}
                      </div>
                      <div className="text-[10px] font-bold text-[#a1a1aa]">
                        {isAr ? 'دقة الأسود' : 'Black Accuracy'}
                      </div>
                      <div className="text-2xl font-mono font-extrabold tabular-nums">
                        {review.accuracyBlack}%
                      </div>
                    </div>
                    <div className="text-end tabular-nums shrink-0">
                      <div className="text-[11px] font-bold text-[#a1a1aa]">
                        {pgnMeta.blackElo ? (isAr ? 'التصنيف' : 'Elo') : isAr ? 'المتوقع' : 'Est. Elo'}
                      </div>
                      <div className="text-base font-mono font-extrabold text-[#e4e4e7]">
                        {pgnMeta.blackElo || review.estimatedEloBlack}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Evaluation Graph */}
              {review && (
                <EvalGraph
                  moves={review.moves}
                  activePly={activePly}
                  onSelectPly={(ply) => {
                    setFollowUpFen(null);
                    setActivePly(ply);
                  }}
                />
              )}

              {/* Current Move Written Coach Card (Text-Only) */}
              <div
                className={`rounded-lg p-3.5 border space-y-2.5 transition-colors duration-200 ${
                  currentReviewMove?.classification === 'brilliant'
                    ? 'bg-[#173636] border-[#2ce0d9]/60 shadow-[0_0_24px_rgba(27,172,166,0.22)]'
                    : currentReviewMove?.classification === 'great'
                    ? 'bg-[#1a2b3d] border-[#5ca8f5]/50 shadow-[0_0_18px_rgba(76,148,224,0.18)]'
                    : currentReviewMove?.classification === 'blunder'
                    ? 'bg-[#361d1d] border-[#e0524f]/50'
                    : currentReviewMove?.classification === 'best'
                    ? 'bg-[#25301f] border-[#e4e4e7]/45'
                    : 'bg-[#0d0d12] border-white/5'
                }`}
              >
                {currentReviewMove ? (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        {currentReviewMove.classification && (
                          <MoveBadge classification={currentReviewMove.classification} size="lg" />
                        )}
                        <div>
                          <div className="font-bold text-white text-base flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5" dir="ltr">
                              <span className="font-mono text-[#a1a1aa] text-sm">
                                {currentReviewMove.moveNumber}.{currentReviewMove.color === 'b' ? '..' : ''}
                              </span>
                              <FigurineMove san={currentReviewMove.san} active size="md" />
                            </span>
                            {currentReviewMove.classification === 'brilliant' && (
                              <span className="text-[11px] font-sans font-extrabold text-[#70fff9]">
                                {isAr ? 'عبقرية!' : 'Brilliant!'}
                              </span>
                            )}
                          </div>
                          <div
                            className={`text-xs font-bold ${
                              currentReviewMove.classification === 'brilliant'
                                ? 'text-[#70fff9]'
                                : currentReviewMove.classification === 'great'
                                ? 'text-[#8cc7ff]'
                                : currentReviewMove.classification === 'blunder'
                                ? 'text-[#ff8784]'
                                : currentReviewMove.classification === 'best'
                                ? 'text-[#b9e86f]'
                                : 'text-[#a1a1aa]'
                            }`}
                          >
                            {currentReviewMove.classification
                              ? isAr
                                ? CLASSIFICATION_META[currentReviewMove.classification].labelAr
                                : CLASSIFICATION_META[currentReviewMove.classification].labelEn
                              : ''}
                            {currentReviewMove.bestMoveSan && currentReviewMove.bestMoveSan !== currentReviewMove.san
                              ? isAr
                                ? ` · الأفضل كانت ${currentReviewMove.bestMoveSan}`
                                : ` · Best was ${currentReviewMove.bestMoveSan}`
                              : ''}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={enterFreeFromCurrent}
                          className="px-2.5 py-1.5 rounded bg-[#1baca6]/20 hover:bg-[#1baca6]/30 border border-[#1baca6]/40 text-xs font-bold text-[#5ce1db] flex items-center gap-1 cursor-pointer"
                        >
                          <FlaskConical className="w-3.5 h-3.5" />
                          <span>{isAr ? 'جرّب نقلة' : 'Explore'}</span>
                        </button>
                        {currentReviewMove.pvLine && currentReviewMove.pvLine.length > 0 && (
                          <button
                            type="button"
                            onClick={() => void handleShowFollowUp()}
                            className="px-3 py-1.5 rounded bg-[#121218] hover:bg-[#16161c] text-xs font-bold text-[#e4e4e7] flex items-center gap-1.5 cursor-pointer"
                          >
                            <Play className="w-3.5 h-3.5 text-[#e4e4e7]" />
                            <span>{isAr ? 'أظهر التكملة' : 'Show Follow-up'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-sm text-[#f0efe9] leading-relaxed">
                      {isAr ? currentReviewMove.commentAr : currentReviewMove.commentEn}
                    </p>
                    <p className="text-xs text-[#c4b078]">
                      {isAr ? currentReviewMove.coachAr : currentReviewMove.coachEn}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[#a1a1aa]">
                    {isAr
                      ? 'اضغط على أي نقلة من القائمة أو حرّك أي قطعة مباشرة على الرقعة للتحليل الحر.'
                      : 'Click any move or drag any piece directly on the board to analyze freely.'}
                  </p>
                )}
              </div>

              {/* Classification Breakdown Grid */}
              {review && (
                <div className="bg-[#0d0d12] rounded-lg p-3 border border-white/5 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs tabular-nums">
                  {SUMMARY_BADGES.map((cls) => {
                    const meta = CLASSIFICATION_META[cls];
                    return (
                      <div
                        key={cls}
                        className="flex items-center justify-between px-2 py-1.5 rounded bg-[#09090d]"
                      >
                        <span className="flex items-center gap-1.5">
                          <MoveBadge classification={cls} size="xs" showTooltip={false} />
                          <span className="text-[#a1a1aa] truncate">
                            {isAr ? meta.labelAr : meta.labelEn}
                          </span>
                        </span>
                        <span className="font-mono font-bold text-white">
                          {review.countsWhite[cls]}/{review.countsBlack[cls]}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Move List with Inline Badges */}
              {review && (
                <div className="bg-[#0d0d12] rounded-lg border border-white/5 overflow-hidden">
                  <div className="max-h-[210px] overflow-y-auto overscroll-contain bg-[#0d0d12]" dir="ltr">
                    {movePairs.map((pair, rowIdx) => {
                      const activeAccent = (cls?: MoveClassification) =>
                        cls ? CLASSIFICATION_META[cls].color : '#e4e4e7';
                      return (
                        <div
                          key={pair.num}
                          className={`grid grid-cols-[38px_1fr_1fr] items-center text-[13px] ${
                            rowIdx % 2 === 0 ? 'bg-[#14141b]' : 'bg-[#0d0d12]'
                          }`}
                        >
                          <span className="text-center text-[#8e8a84] font-semibold text-[12px] py-1.5 tabular-nums select-none">
                            {pair.num}.
                          </span>
                          <button
                            type="button"
                            disabled={!pair.w}
                            onClick={() => {
                              setFollowUpFen(null);
                              if (pair.w) setActivePly(pair.w.ply);
                            }}
                            style={
                              activePly === pair.w?.ply
                                ? { borderBottomColor: activeAccent(pair.w?.classification) }
                                : undefined
                            }
                            className={`flex items-center justify-between gap-1 px-2 py-1 mx-0.5 my-0.5 rounded-[3px] text-left transition-colors cursor-pointer disabled:cursor-default ${
                              activePly === pair.w?.ply
                                ? 'bg-[#22201b] text-white font-bold border-b-2'
                                : 'text-[#d8d5cf] font-semibold hover:bg-white/5'
                            }`}
                          >
                            {pair.w ? (
                              <FigurineMove san={pair.w.san} active={activePly === pair.w.ply} />
                            ) : (
                              <span />
                            )}
                            {pair.w?.classification && (
                              <MoveBadge classification={pair.w.classification} size="xs" />
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={!pair.b}
                            onClick={() => {
                              setFollowUpFen(null);
                              if (pair.b) setActivePly(pair.b.ply);
                            }}
                            style={
                              activePly === pair.b?.ply
                                ? { borderBottomColor: activeAccent(pair.b?.classification) }
                                : undefined
                            }
                            className={`flex items-center justify-between gap-1 px-2 py-1 mx-0.5 my-0.5 rounded-[3px] text-left transition-colors cursor-pointer disabled:cursor-default ${
                              activePly === pair.b?.ply
                                ? 'bg-[#22201b] text-white font-bold border-b-2'
                                : 'text-[#d8d5cf] font-semibold hover:bg-white/5'
                            }`}
                          >
                            {pair.b ? (
                              <FigurineMove san={pair.b.san} active={activePly === pair.b.ply} />
                            ) : (
                              <span />
                            )}
                            {pair.b?.classification && (
                              <MoveBadge classification={pair.b.classification} size="xs" />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-4 gap-1.5 p-2 bg-[#09090d] border-t border-white/5">
                    {[
                      { label: '.PGN', fn: () => downloadTextFile('review.pgn', pgnInput) },
                      { label: '.FEN', fn: () => downloadTextFile('review.fen', displayedFen) },
                      {
                        label: '.JSON',
                        fn: () =>
                          downloadTextFile(
                            'review.json',
                            buildJsonExport(pgnInput, displayedFen, review.moves),
                            'application/json'
                          ),
                      },
                      {
                        label: '.TXT',
                        fn: () =>
                          downloadTextFile(
                            'review.txt',
                            buildTxtTranscript(pgnInput, displayedFen, review.moves)
                          ),
                      },
                    ].map((ex) => (
                      <button
                        key={ex.label}
                        type="button"
                        onClick={ex.fn}
                        className="py-1.5 rounded bg-[#121218] hover:bg-[#16161c] text-[11px] font-mono font-bold text-[#e4e4e7] flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>{ex.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {review && (
        <HighlightVideoModal
          open={showVideoModal}
          onClose={() => setShowVideoModal(false)}
          game={{
            pgn: pgnInput,
            playerName: pgnMeta.white || profile.username,
            playerElo: pgnMeta.whiteElo || review.estimatedEloWhite,
            opponentName: pgnMeta.black || (isAr ? 'الأسود' : 'Black'),
            opponentElo: pgnMeta.blackElo || review.estimatedEloBlack,
            opponentAvatarUrl:
              getKnownAvatarForPlayerName(pgnMeta.black) ||
              getKnownAvatarForPlayerName(pgnMeta.white),
            result: pgnMeta.result || 'win',
            reasonLabel:
              pgnMeta.event || (isAr ? review.openingAr : review.openingEn),
            openingLabel: pgnMeta.opening
              ? pgnMeta.eco
                ? `${pgnMeta.eco} · ${pgnMeta.opening}`
                : pgnMeta.opening
              : isAr
              ? review.openingAr
              : review.openingEn,
            boardTheme: profile.preferences.boardTheme,
            lang,
            classificationsByPly: Object.fromEntries(
              review.moves.map((m) => [m.ply, m.classification])
            ),
          }}
        />
      )}
    </div>
  );
};
