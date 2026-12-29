import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import {
  RotateCcw,
  Lightbulb,
  Repeat2,
  Flag,
  Handshake,
  Link2,
  Download,
  Copy,
  Check,
  Sparkles,
  BookOpen,
  BarChart3,
  Undo2,
  Film,
  Box,
  MessageSquareText,
  Lock,
} from 'lucide-react';
import { useSubscription } from '../context/SubscriptionContext';
import {
  BoardArrow,
  BotProfile,
  Language,
  MoveRecord,
  SavedGame,
  TimeControl,
  UserProfile,
} from '../types/chess';
import { ChessBoard } from './ChessBoard';
import { BotAvatar } from './BotAvatar';
import { MoveBadge } from './MoveBadge';
import { FigurineMove } from './FigurineMove';
import { HighlightVideoModal } from './HighlightVideoModal';
import { detectOpening } from '../data/openings';
import {
  classifyMove,
  stockfishService,
  uciLineToSan,
} from '../engine/stockfishService';
import { generateInstantCommentary } from '../engine/commentator';
import {
  buildJsonExport,
  buildShareableAnalysisUrl,
  buildTxtTranscript,
  copyToClipboard,
  downloadTextFile,
} from '../utils/export';
import {
  playCaptureSound,
  playCastleSound,
  playCheckSound,
  playGameEndSound,
  playGameStartSound,
  playLowTimeSound,
  playMoveSound,
  playPremoveSound,
  playPromoteSound,
  unlockAudio,
} from '../utils/sound';
import { fastMaterialDelta, isMobileDevice } from '../utils/device';

interface PlayViewProps {
  profile: UserProfile;
  bot: BotProfile;
  timeControl: TimeControl;
  lang: Language;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onSaveGame: (game: SavedGame) => void;
  onReviewGame: (pgn: string) => void;
  onChangeBot: () => void;
}

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const PlayView: React.FC<PlayViewProps> = ({
  profile,
  bot,
  timeControl,
  lang,
  onUpdateProfile,
  onSaveGame,
  onReviewGame,
  onChangeBot,
}) => {
  const isAr = lang === 'ar';
  const { canUseMovePrediction: isPro, openUpgrade } = useSubscription();
  const chessRef = useRef(new Chess());
  const gameSavedRef = useRef(false);
  const latestPlyRef = useRef(0);
  const lastBestMoveUciRef = useRef<string | null>(null);

  const [fen, setFen] = useState(chessRef.current.fen());
  const [playerColor, setPlayerColor] = useState<'w' | 'b'>('w');
  const [flipped, setFlipped] = useState(false);
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [viewPly, setViewPly] = useState<number>(0);
  const [evalCp, setEvalCp] = useState(0);
  const [mateIn, setMateIn] = useState<number | null>(null);
  const [hintArrow, setHintArrow] = useState<BoardArrow | null>(null);
  const [premove, setPremove] = useState<{ from: string; to: string } | null>(null);
  const [botThinking, setBotThinking] = useState(false);

  const [whiteTime, setWhiteTime] = useState(timeControl.initialSeconds);
  const [blackTime, setBlackTime] = useState(timeControl.initialSeconds);
  const [gameOver, setGameOver] = useState<{
    result: 'win' | 'loss' | 'draw';
    reasonAr: string;
    reasonEn: string;
    ratingChange: number;
  } | null>(null);

  const [commentaryText, setCommentaryText] = useState(
    isAr ? bot.greetingAr : bot.greetingEn
  );
  const [coachText, setCoachText] = useState(
    isAr
      ? 'ركز في المباراة — مراجعة وتقييم جميع النقلات متاحة فور انتهاء اللعب.'
      : 'Stay focused—full Game Review & move badges unlock right after the match.'
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [engineStatus, setEngineStatus] = useState<'idle' | 'loading' | 'ready' | 'fallback'>(
    stockfishService.getStatus()
  );

  useEffect(() => {
    const unsub1 = stockfishService.subscribe(setEngineStatus);
    void stockfishService.init();
    return () => {
      unsub1();
    };
  }, []);

  // Scroll ONLY the internal move list box (never jumps the page viewport)
  const moveListContainerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = moveListContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [moves.length]);

  const finishGame = useCallback(
    (result: 'win' | 'loss' | 'draw', reasonAr: string, reasonEn: string) => {
      if (gameSavedRef.current) return;
      gameSavedRef.current = true;
      setPremove(null);
      setBotThinking(false);

      const delta = 0;

      setGameOver({ result, reasonAr, reasonEn, ratingChange: delta });
      playGameEndSound(result === 'win');

      const opening = detectOpening(moves.map((m) => m.san));
      const saved: SavedGame = {
        id: `g-${Date.now()}`,
        date: new Date().toISOString(),
        opponentId: bot.id,
        opponentNameAr: bot.nameAr,
        opponentNameEn: bot.nameEn,
        opponentElo: bot.elo,
        playerColor,
        result,
        resultReason: reasonEn,
        timeControlId: timeControl.id,
        category: timeControl.category,
        ratingChange: delta,
        pgn: chessRef.current.pgn(),
        fen: chessRef.current.fen(),
        movesCount: moves.length,
        openingAr: opening?.nameAr,
        openingEn: opening?.nameEn,
      };
      onSaveGame(saved);
      onUpdateProfile((prev) => ({
        ...prev,
        stats: {
          ...prev.stats,
          wins: prev.stats.wins + (result === 'win' ? 1 : 0),
          losses: prev.stats.losses + (result === 'loss' ? 1 : 0),
          draws: prev.stats.draws + (result === 'draw' ? 1 : 0),
        },
      }));
    },
    [bot, moves, onSaveGame, onUpdateProfile, playerColor, timeControl]
  );

  // Game Clock tick
  useEffect(() => {
    if (gameOver || moves.length === 0) return;
    const interval = setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((prev) => {
          const next = prev - 1;
          if (next === 10) playLowTimeSound();
          if (next <= 0) {
            finishGame(
              playerColor === 'w' ? 'loss' : 'win',
              'انتهاء الوقت',
              'Timeout'
            );
            return 0;
          }
          return next;
        });
      } else {
        setBlackTime((prev) => {
          const next = prev - 1;
          if (next === 10) playLowTimeSound();
          if (next <= 0) {
            finishGame(
              playerColor === 'b' ? 'loss' : 'win',
              'انتهاء الوقت',
              'Timeout'
            );
            return 0;
          }
          return next;
        });
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [finishGame, gameOver, moves.length, playerColor]);

  const triggerMoveSound = (san: string, captured?: string, promotion?: string) => {
    if (san.includes('#') || san.includes('+')) playCheckSound();
    else if (san === 'O-O' || san === 'O-O-O') playCastleSound();
    else if (promotion) playPromoteSound();
    else if (captured) playCaptureSound();
    else playMoveSound();
  };

  const processAppliedMove = useCallback(
    async (
      fenBefore: string,
      applied: ReturnType<Chess['move']>,
      prevEvalCp: number,
      prevMate: number | null,
      prevBestUci: string | null | undefined,
      priorMoves: MoveRecord[]
    ) => {
      const fenAfter = chessRef.current.fen();
      setFen(fenAfter);
      setHintArrow(null);
      triggerMoveSound(applied.san, applied.captured, applied.promotion);

      // Clock increment
      if (timeControl.incrementSeconds > 0 && priorMoves.length > 0) {
        if (applied.color === 'w') setWhiteTime((t) => t + timeControl.incrementSeconds);
        else setBlackTime((t) => t + timeControl.incrementSeconds);
      }

      const sansSoFar = [...priorMoves.map((m) => m.san), applied.san];
      const opening = detectOpening(sansSoFar);
      const isBook = !!opening && sansSoFar.length <= opening.moves.length;

      // Instant placeholder move record so UI updates in <16ms
      const ply = priorMoves.length + 1;
      const moveNumber = Math.floor((ply - 1) / 2) + 1;
      const initialRec: MoveRecord = {
        ply,
        moveNumber,
        color: applied.color,
        san: applied.san,
        from: applied.from,
        to: applied.to,
        uci: `${applied.from}${applied.to}${applied.promotion || ''}`,
        piece: applied.piece,
        captured: applied.captured,
        promotion: applied.promotion,
        fenBefore,
        fenAfter,
        evalCp: prevEvalCp,
        mateIn: prevMate,
        classification: isBook ? 'book' : undefined,
        openingName: opening?.nameAr,
      };

      const nextList = [...priorMoves, initialRec];
      setMoves(nextList);
      setViewPly(ply);

      // Check game over immediately
      if (chessRef.current.isGameOver()) {
        if (chessRef.current.isCheckmate()) {
          const winner = applied.color;
          finishGame(
            winner === playerColor ? 'win' : 'loss',
            'كش مات!',
            'Checkmate!'
          );
        } else {
          finishGame('draw', 'تعادل', 'Draw');
        }
      }

      // Yield 1 frame so mobile browsers paint the moved piece in <16ms before engine work
      await new Promise<void>((res) => setTimeout(res, 0));

      // Live Stockfish evaluation + classification (lighter budget on mobile/Android for zero lag)
      const mobile = isMobileDevice();
      const evalAfter = await stockfishService.evaluate(
        fenAfter,
        mobile ? 5 : 8,
        mobile ? 140 : 280
      );
      lastBestMoveUciRef.current = evalAfter.bestMoveUci;
      setEvalCp(evalAfter.cp);
      setMateIn(evalAfter.mate);

      const isSacrifice =
        (applied.piece === 'q' || applied.piece === 'r' || applied.piece === 'b' || applied.piece === 'n') &&
        chessRef.current.isAttacked(applied.to as Square, applied.color === 'w' ? 'b' : 'w') &&
        !applied.captured;

      const { classification, cpLoss } = classifyMove(
        prevEvalCp,
        evalAfter.cp,
        applied.color,
        initialRec.uci,
        prevBestUci,
        isBook,
        isSacrifice,
        prevMate,
        evalAfter.mate
      );

      const bestSan = prevBestUci ? uciLineToSan(fenBefore, [prevBestUci])[0] : undefined;

      // Instant Smart Tactical NLG Commentary
      const nlgInput = {
        fenBefore,
        fenAfter,
        san: applied.san,
        piece: applied.piece,
        captured: applied.captured,
        color: applied.color,
        evalBeforeCp: prevEvalCp,
        evalAfterCp: evalAfter.cp,
        mateIn: evalAfter.mate,
        classification,
        openingNameAr: opening?.nameAr,
        openingNameEn: opening?.nameEn,
        bestMoveSan: bestSan,
        moveNumber,
        style: profile.preferences.commentaryStyle,
      };
      const nlg = generateInstantCommentary(nlgInput);

      const isMateMove = applied.san.includes('#');
      const liveHeadlineAr = isMateMove
        ? 'كش مات! انتهت المباراة!'
        : applied.san.includes('+')
        ? `كش ملك! ${applied.san}`
        : applied.san === 'O-O' || applied.san === 'O-O-O'
        ? 'تبييت وتأمين للملك!'
        : applied.captured
        ? `أخذ قوي! ${applied.san}`
        : opening
        ? `${opening.nameAr}`
        : `نقلة ${applied.san}`;
      const liveHeadlineEn = isMateMove
        ? 'Checkmate! Game over!'
        : applied.san.includes('+')
        ? `Check! ${applied.san}`
        : applied.san === 'O-O' || applied.san === 'O-O-O'
        ? 'King safely castled!'
        : applied.captured
        ? `Capture! ${applied.san}`
        : opening
        ? `${opening.nameEn}`
        : `Move ${applied.san}`;

      setCommentaryText(isAr ? liveHeadlineAr : liveHeadlineEn);
      setCoachText(
        isMateMove || chessRef.current.isGameOver()
          ? isAr
            ? 'انتهت المباراة! اضغط "مراجعة المباراة" لكشف البرلينت والأخطاء.'
            : 'Match complete! Tap Game Review to reveal every Brilliant and blunder.'
          : isAr
          ? 'المراجعة والتقييم مخفيان أثناء اللعب — استكشفهما بعد المباراة.'
          : 'Live badges are hidden during play—explore full review after the game.'
      );

      setMoves((prev) =>
        prev.map((m) =>
          m.ply === ply
            ? {
                ...m,
                evalCp: evalAfter.cp,
                mateIn: evalAfter.mate,
                classification,
                bestMoveUci: prevBestUci || undefined,
                bestMoveSan: bestSan,
                pvLine: evalAfter.pv.length ? uciLineToSan(fenAfter, evalAfter.pv) : [],
                cpLoss,
                commentAr: nlg.textAr,
                commentEn: nlg.textEn,
                coachAr: nlg.coachAr,
                coachEn: nlg.coachEn,
              }
            : m
        )
      );

      latestPlyRef.current = ply;

      return { evalAfter, nextList };
    },
    [bot, finishGame, isAr, lang, playerColor, profile.preferences, timeControl.incrementSeconds]
  );

  const playBotTurn = useCallback(
    async (currentMoves: MoveRecord[], currentEvalCp: number, currentMate: number | null) => {
      if (chessRef.current.isGameOver() || chessRef.current.turn() === playerColor) return;
      setBotThinking(true);
      const thinkDelay = 420 + Math.random() * 480;
      const fenBefore = chessRef.current.fen();

      const [bestUci] = await Promise.all([
        stockfishService.getBestMove(fenBefore, bot.elo, bot.randomness),
        new Promise((res) => setTimeout(res, thinkDelay)),
      ]);

      setBotThinking(false);
      if (!bestUci || chessRef.current.isGameOver() || chessRef.current.turn() === playerColor) return;

      try {
        const applied = chessRef.current.move({
          from: bestUci.slice(0, 2),
          to: bestUci.slice(2, 4),
          promotion: bestUci.length > 4 ? bestUci[4] : 'q',
        });
        if (!applied) return;
        await processAppliedMove(fenBefore, applied, currentEvalCp, currentMate, bestUci, currentMoves);
      } catch {
        // Ignore stale turn
      }
    },
    [bot.elo, bot.randomness, playerColor, processAppliedMove]
  );

  // Execute queued premove immediately when it becomes player's turn
  useEffect(() => {
    if (!premove || gameOver || botThinking) return;
    if (chessRef.current.turn() !== playerColor) return;

    const { from, to } = premove;
    setPremove(null);
    const fenBefore = chessRef.current.fen();
    try {
      const applied = chessRef.current.move({ from, to, promotion: 'q' });
      if (!applied) return;
      void (async () => {
        const res = await processAppliedMove(
          fenBefore,
          applied,
          evalCp,
          mateIn,
          lastBestMoveUciRef.current,
          moves
        );
        if (res && !chessRef.current.isGameOver()) {
          void playBotTurn(res.nextList, res.evalAfter.cp, res.evalAfter.mate);
        }
      })();
    } catch {
      // Illegal premove simply clears
    }
  }, [botThinking, evalCp, gameOver, mateIn, moves, playBotTurn, playerColor, premove, processAppliedMove]);

  const handlePlayerMove = (from: string, to: string, promotion?: string): boolean => {
    if (gameOver || botThinking || viewPly !== moves.length) {
      if (viewPly !== moves.length) setViewPly(moves.length);
      return false;
    }
    if (chessRef.current.turn() !== playerColor) return false;

    unlockAudio();
    const fenBefore = chessRef.current.fen();
    try {
      const applied = chessRef.current.move({ from, to, promotion });
      if (!applied) return false;

      void (async () => {
        const res = await processAppliedMove(
          fenBefore,
          applied,
          evalCp,
          mateIn,
          lastBestMoveUciRef.current,
          moves
        );
        if (res && !chessRef.current.isGameOver()) {
          void playBotTurn(res.nextList, res.evalAfter.cp, res.evalAfter.mate);
        }
      })();
      return true;
    } catch {
      return false;
    }
  };

  const handleNewGame = (nextColor?: 'w' | 'b') => {
    const color = nextColor || playerColor;
    chessRef.current = new Chess();
    gameSavedRef.current = false;
    lastBestMoveUciRef.current = null;
    latestPlyRef.current = 0;
    setPlayerColor(color);
    setFlipped(color === 'b');
    setFen(chessRef.current.fen());
    setMoves([]);
    setViewPly(0);
    setEvalCp(0);
    setMateIn(null);
    setHintArrow(null);
    setPremove(null);
    setGameOver(null);
    setWhiteTime(timeControl.initialSeconds);
    setBlackTime(timeControl.initialSeconds);
    setCommentaryText(isAr ? bot.greetingAr : bot.greetingEn);
    setCoachText(isAr ? 'مباراة جديدة — بالتوفيق!' : 'Fresh game—good luck!');
    playGameStartSound();

    if (color === 'b') {
      void playBotTurn([], 0, null);
    }
  };

  const handleTakeback = () => {
    if (moves.length === 0 || gameOver) return;
    const pliesToUndo = chessRef.current.turn() === playerColor && moves.length >= 2 ? 2 : 1;
    for (let i = 0; i < pliesToUndo; i++) {
      chessRef.current.undo();
    }
    const nextMoves = moves.slice(0, Math.max(0, moves.length - pliesToUndo));
    setMoves(nextMoves);
    setViewPly(nextMoves.length);
    setFen(chessRef.current.fen());
    const last = nextMoves[nextMoves.length - 1];
    setEvalCp(last?.evalCp ?? 0);
    setMateIn(last?.mateIn ?? null);
    setHintArrow(null);
    setPremove(null);
  };

  const handleHint = async () => {
    if (gameOver || chessRef.current.isGameOver()) return;
    if (!isPro) {
      openUpgrade('move-prediction');
      return;
    }
    const res = await stockfishService.evaluate(chessRef.current.fen(), 8, 300);
    if (res.bestMoveUci) {
      setHintArrow({
        from: res.bestMoveUci.slice(0, 2),
        to: res.bestMoveUci.slice(2, 4),
        color: '#e4e4e7',
      });
      const san = uciLineToSan(chessRef.current.fen(), [res.bestMoveUci])[0];
      setCoachText(
        isAr
          ? `تلميح المحرك: فكّر بجدية في النقلة ${san || res.bestMoveUci}.`
          : `Engine Hint: consider ${san || res.bestMoveUci}.`
      );
    }
  };

  const handleOfferDraw = () => {
    if (gameOver || moves.length < 6) {
      setCoachText(
        isAr ? 'لا يمكن طلب التعادل قبل 3 نقلات كاملة.' : 'Complete at least 3 moves before offering a draw.'
      );
      return;
    }
    const playerAdvantage = playerColor === 'w' ? evalCp : -evalCp;
    if (playerAdvantage >= -40) {
      finishGame('draw', 'تعادل بالاتفاق', 'Draw by agreement');
    } else {
      setCoachText(
        isAr
          ? `${bot.nameAr} يرفض التعادل لأنه يشعر بأفضلية في الموقف!`
          : `${bot.nameEn} declines the draw and plays on for the advantage!`
      );
    }
  };

  const handleCopy = async (id: string, value: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const displayedFen =
    viewPly === 0
      ? new Chess().fen()
      : moves[viewPly - 1]?.fenAfter || fen;
  const displayedMove = viewPly > 0 ? moves[viewPly - 1] : null;
  const activeOpening = useMemo(
    () => detectOpening(moves.slice(0, viewPly || moves.length).map((m) => m.san)),
    [moves, viewPly]
  );

  // Move pairs for table rendering
  const movePairs = useMemo(() => {
    const pairs: Array<{ num: number; white?: MoveRecord; black?: MoveRecord }> = [];
    for (let i = 0; i < moves.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: moves[i],
        black: moves[i + 1],
      });
    }
    return pairs;
  }, [moves]);

  // Material advantage display (O(64) direct FEN scan — zero Chess allocation per render)
  const materialDelta = useMemo(() => fastMaterialDelta(displayedFen), [displayedFen]);

  const topIsBlack = !flipped;
  const topTime = topIsBlack ? blackTime : whiteTime;
  const bottomTime = topIsBlack ? whiteTime : blackTime;
  const topIsBot = (topIsBlack && playerColor === 'w') || (!topIsBlack && playerColor === 'b');

  const pgnText = chessRef.current.pgn() || '1. e4';

  return (
    <div className="w-full max-w-[1280px] mx-auto px-3 sm:px-5 py-3 pb-24 lg:pb-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Board Column */}
        <div className="lg:col-span-7 xl:col-span-7 space-y-2 max-w-[660px] mx-auto w-full">
          {/* Live Opening Banner */}
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-[#0d0d12] rounded-md border border-white/5 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <BookOpen className="w-3.5 h-3.5 text-[#a88865] shrink-0" />
              <span className="font-bold text-[#e4e4e7] truncate">
                {activeOpening
                  ? isAr
                    ? `${activeOpening.eco} · ${activeOpening.nameAr}`
                    : `${activeOpening.eco} · ${activeOpening.nameEn}`
                  : isAr
                  ? 'موقف انطلاق المباراة'
                  : 'Starting Position'}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onUpdateProfile((prev) => ({
                    ...prev,
                    preferences: {
                      ...prev.preferences,
                      pieceStyle: prev.preferences.pieceStyle === '3d' ? '2d' : '3d',
                    },
                  }))
                }
                className={`px-2 py-0.5 rounded border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                  profile.preferences.pieceStyle === '3d'
                    ? 'bg-[#1baca6]/20 border-[#1baca6]/50 text-[#5eead4]'
                    : 'bg-[#121218] border-white/10 text-[#a1a1aa]'
                }`}
              >
                <Box className="w-3 h-3" />
                <span>{profile.preferences.pieceStyle === '3d' ? '3D' : '2D'}</span>
              </button>
              <span className="text-[#a1a1aa] whitespace-nowrap">
                {engineStatus === 'ready'
                  ? `${stockfishService.getEngineName()} WASM`
                  : engineStatus === 'loading'
                  ? isAr
                    ? 'جارٍ تحميل SF19...'
                    : 'Loading SF19...'
                  : isAr
                  ? 'محرك فوري'
                  : 'Fast Engine'}
              </span>
            </div>
          </div>

          {/* Top Player Bar */}
          <div className="flex items-center justify-between px-2 py-1">
            <div className="flex items-center gap-2.5 min-w-0">
              {topIsBot ? (
                <BotAvatar bot={bot} size="sm" />
              ) : (
                <div className="w-9 h-9 rounded-md bg-[#22201b] flex items-center justify-center font-bold text-white text-sm shrink-0">
                  {profile.username.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-white truncate">
                    {topIsBot ? (isAr ? bot.nameAr : bot.nameEn) : profile.username}
                  </span>
                  <span className="text-xs text-[#a1a1aa] tabular-nums">
                    ({topIsBot ? bot.elo : profile.ratings[timeControl.category]})
                  </span>
                </div>
                <div className="text-[11px] text-[#a1a1aa] truncate">
                  {topIsBot && botThinking
                    ? isAr
                      ? 'يفكر في النقلة...'
                      : 'Thinking...'
                    : ((topIsBlack && materialDelta < 0) || (!topIsBlack && materialDelta > 0))
                    ? `+${Math.abs(materialDelta)}`
                    : ''}
                </div>
              </div>
            </div>

            <div
              className={`px-3 py-1.5 rounded font-mono font-bold text-[15px] tabular-nums ${
                (topIsBlack ? chessRef.current.turn() === 'b' : chessRef.current.turn() === 'w') &&
                !gameOver
                  ? topTime <= 20
                    ? 'bg-[#ca3431] text-white'
                    : 'bg-[#f2f1ed] text-[#09090d]'
                  : 'bg-[#0d0d12] text-[#a1a1aa]'
              }`}
            >
              {formatClock(topTime)}
            </div>
          </div>

          {/* Interactive Chessboard + Eval Bar */}
          <ChessBoard
            fen={displayedFen}
            flipped={flipped}
            theme={profile.preferences.boardTheme}
            pieceStyle={profile.preferences.pieceStyle || '2d'}
            showCoords={profile.preferences.showCoords}
            showEvalBar={Boolean(gameOver) && profile.preferences.showEvalBar}
            evalCp={displayedMove?.evalCp ?? evalCp}
            mateIn={displayedMove?.mateIn ?? mateIn}
            interactive={!gameOver && viewPly === moves.length}
            playerColor={playerColor}
            lastMove={displayedMove ? { from: displayedMove.from, to: displayedMove.to } : null}
            lastMoveBadge={
              gameOver && displayedMove?.classification
                ? { square: displayedMove.to, classification: displayedMove.classification }
                : null
            }
            lang={lang}
            premove={premove}
            arrows={hintArrow ? [hintArrow] : []}
            onMove={handlePlayerMove}
            onPremove={(from, to) => {
              setPremove({ from, to });
              playPremoveSound();
            }}
            onClearPremove={() => setPremove(null)}
          />

          {/* Bottom Player Bar */}
          <div className="flex items-center justify-between px-2 py-1">
            <div className="flex items-center gap-2.5 min-w-0">
              {!topIsBot ? (
                <BotAvatar bot={bot} size="sm" />
              ) : (
                <div className="w-9 h-9 rounded-md bg-[#22201b] flex items-center justify-center font-bold text-white text-sm shrink-0">
                  {profile.username.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-white truncate">
                    {!topIsBot ? (isAr ? bot.nameAr : bot.nameEn) : profile.username}
                  </span>
                  <span className="text-xs text-[#a1a1aa] tabular-nums">
                    ({!topIsBot ? bot.elo : profile.ratings[timeControl.category]})
                  </span>
                </div>
                <div className="text-[11px] text-[#e4e4e7] tabular-nums">
                  {((!topIsBlack && materialDelta < 0) || (topIsBlack && materialDelta > 0))
                    ? `+${Math.abs(materialDelta)}`
                    : premove
                    ? isAr
                      ? 'نقلة مسبقة محجوزة'
                      : 'Premove queued'
                    : ''}
                </div>
              </div>
            </div>

            <div
              className={`px-3 py-1.5 rounded font-mono font-bold text-[15px] tabular-nums ${
                (!topIsBlack ? chessRef.current.turn() === 'b' : chessRef.current.turn() === 'w') &&
                !gameOver
                  ? bottomTime <= 20
                    ? 'bg-[#ca3431] text-white'
                    : 'bg-[#f2f1ed] text-[#09090d]'
                  : 'bg-[#0d0d12] text-[#a1a1aa]'
              }`}
            >
              {formatClock(bottomTime)}
            </div>
          </div>
        </div>

        {/* Right/Start Panel: AI Commentator + Move List + Controls + Exports */}
        <div className="lg:col-span-5 xl:col-span-5 space-y-3">
          {/* Live Written Commentary Card */}
          <div className="bg-[#0d0d12] rounded-lg p-3.5 border border-white/5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BotAvatar bot={bot} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-extrabold text-white truncate flex items-center gap-1.5">
                    <MessageSquareText className="w-4 h-4 text-[#e4e4e7] shrink-0" />
                    <span>{isAr ? 'التعليق الكتابي المباشر' : 'Live Text Commentary'}</span>
                  </div>
                  <div className="text-[11px] text-[#e4e4e7] font-semibold">
                    {isAr
                      ? '● تحليل نصّي فوري مع نصائح المدرب'
                      : '● Instant written commentary & coach notes'}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Commentary Box (fixed height so adding words never shifts or scrolls the page) */}
            <div className="bg-[#09090d] rounded-md p-3 space-y-1.5 border border-white/5 h-[116px] overflow-y-auto overscroll-contain">
              <p className="text-[13.5px] leading-relaxed font-semibold text-[#f5f3ee]">
                {commentaryText}
              </p>
              <p className="text-xs text-[#c4b078]">
                {isAr ? 'نصيحة المدرب: ' : 'Coach: '}
                {coachText}
              </p>
            </div>
          </div>

          {/* Live Move History with INLINE Classification Badges */}
          <div className="bg-[#0d0d12] rounded-lg border border-white/5 overflow-hidden">
            <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-white/5">
              <span className="text-sm font-extrabold text-white">
                {isAr ? 'سجل النقلات' : 'Move List'}
              </span>
              <span className="text-xs text-[#a1a1aa] tabular-nums">
                {moves.length} {isAr ? 'نقلة' : 'plies'}
              </span>
            </div>

            <div
              ref={moveListContainerRef}
              className="h-[208px] overflow-y-auto overscroll-contain bg-[#0d0d12]"
              dir="ltr"
            >
              {movePairs.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#a1a1aa]" dir={isAr ? 'rtl' : 'ltr'}>
                  {isAr ? 'حرّك أي قطعة على الرقعة لبدء المباراة.' : 'Make your first move on the board.'}
                </div>
              ) : (
                movePairs.map((pair, rowIdx) => (
                  <div
                    key={pair.num}
                    className={`grid grid-cols-[38px_1fr_1fr] items-center text-[13px] ${
                      rowIdx % 2 === 0 ? 'bg-[#14141b]' : 'bg-[#0d0d12]'
                    }`}
                  >
                    <span className="text-center text-[#8e8a84] font-semibold text-[12px] tabular-nums py-1.5 select-none">
                      {pair.num}.
                    </span>
                    <button
                      type="button"
                      disabled={!pair.white}
                      onClick={() => pair.white && setViewPly(pair.white.ply)}
                      className={`flex items-center justify-between gap-1 px-2 py-1 mx-0.5 my-0.5 rounded-[3px] text-left transition-colors cursor-pointer disabled:cursor-default ${
                        viewPly === pair.white?.ply
                          ? 'bg-[#22201b] text-white font-bold border-b-2 border-[#e4e4e7]'
                          : 'text-[#d8d5cf] font-semibold hover:bg-white/5'
                      }`}
                    >
                      {pair.white ? (
                        <FigurineMove san={pair.white.san} active={viewPly === pair.white.ply} />
                      ) : (
                        <span />
                      )}
                      {gameOver && pair.white?.classification && (
                        <MoveBadge classification={pair.white.classification} size="xs" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={!pair.black}
                      onClick={() => pair.black && setViewPly(pair.black.ply)}
                      className={`flex items-center justify-between gap-1 px-2 py-1 mx-0.5 my-0.5 rounded-[3px] text-left transition-colors cursor-pointer disabled:cursor-default ${
                        viewPly === pair.black?.ply
                          ? 'bg-[#22201b] text-white font-bold border-b-2 border-[#e4e4e7]'
                          : 'text-[#d8d5cf] font-semibold hover:bg-white/5'
                      }`}
                    >
                      {pair.black ? (
                        <FigurineMove san={pair.black.san} active={viewPly === pair.black.ply} />
                      ) : (
                        <span />
                      )}
                      {gameOver && pair.black?.classification && (
                        <MoveBadge classification={pair.black.classification} size="xs" />
                      )}
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Primary Board Action Controls */}
            <div className="grid grid-cols-5 gap-1 p-2 bg-[#09090d] border-t border-white/5">
              <button
                type="button"
                onClick={handleTakeback}
                disabled={moves.length === 0 || !!gameOver}
                className="flex flex-col items-center gap-1 py-2 rounded hover:bg-white/5 disabled:opacity-35 text-[10px] font-bold text-[#d4d4d8] cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
                <span>{isAr ? 'تراجع' : 'Undo'}</span>
              </button>
                <button
                  type="button"
                  onClick={handleHint}
                  disabled={!!gameOver}
                  className="flex flex-col items-center gap-1 py-2 rounded hover:bg-white/5 disabled:opacity-35 text-[10px] font-bold text-[#d4d4d8] cursor-pointer"
                >
                  {isPro ? (
                    <Lightbulb className="w-4 h-4 text-[#f4f4f5]" />
                  ) : (
                    <Lock className="w-4 h-4 text-[#f4f4f5]" />
                  )}
                  <span>{isAr ? (isPro ? 'تلميح' : 'توقع Pro') : isPro ? 'Hint' : 'Pro Hint'}</span>
                </button>
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="flex flex-col items-center gap-1 py-2 rounded hover:bg-white/5 text-[10px] font-bold text-[#d4d4d8] cursor-pointer"
              >
                <Repeat2 className="w-4 h-4" />
                <span>{isAr ? 'اقلب' : 'Flip'}</span>
              </button>
              <button
                type="button"
                onClick={handleOfferDraw}
                disabled={!!gameOver}
                className="flex flex-col items-center gap-1 py-2 rounded hover:bg-white/5 disabled:opacity-35 text-[10px] font-bold text-[#d4d4d8] cursor-pointer"
              >
                <Handshake className="w-4 h-4" />
                <span>{isAr ? 'تعادل' : 'Draw'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  finishGame('loss', 'استسلام اللاعب', 'Resignation')
                }
                disabled={!!gameOver}
                className="flex flex-col items-center gap-1 py-2 rounded hover:bg-[#ca3431]/20 disabled:opacity-35 text-[10px] font-bold text-[#e06356] cursor-pointer"
              >
                <Flag className="w-4 h-4" />
                <span>{isAr ? 'استسلام' : 'Resign'}</span>
              </button>
            </div>
          </div>

          {/* Post-Game Review & Phonk Video Edit CTAs (strictly unlocked after the match ends) */}
          {gameOver && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onReviewGame(chessRef.current.pgn())}
                className="w-full py-3 px-4 rounded-lg chess-btn-primary font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <BarChart3 className="w-4 h-4" />
                <span>{isAr ? 'مراجعة المباراة 2.0' : 'Game Review 2.0'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowVideoModal(true)}
                className="w-full py-3 px-4 rounded-lg bg-[#1baca6] hover:bg-[#199e99] text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <Film className="w-4 h-4" />
                <span>{isAr ? 'تصميم فيديو فانك أسطوري' : 'Create Phonk Video Edit'}</span>
              </button>
            </div>
          )}

          {/* One-Click Copy Analysis Link & All Extensions Export Bar */}
          <div className="bg-[#0d0d12] rounded-lg p-3 border border-white/5 space-y-2.5">
            <button
              type="button"
              onClick={() => void handleCopy('link', buildShareableAnalysisUrl(pgnText))}
              className="w-full py-2.5 px-3 rounded-md bg-[#121218] hover:bg-[#16161c] border border-[#e4e4e7]/40 text-xs font-bold text-[#f5d98a] flex items-center justify-center gap-2 cursor-pointer"
            >
              {copiedId === 'link' ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>{isAr ? 'تم نسخ رابط التحليل!' : 'Analysis Link Copied!'}</span>
                </>
              ) : (
                <>
                  <Link2 className="w-4 h-4" />
                  <span>{isAr ? 'نسخ رابط التحليل / Copy Analysis Link' : 'Copy Analysis Link'}</span>
                </>
              )}
            </button>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                {
                  id: 'pgn',
                  label: '.PGN',
                  action: () => downloadTextFile('arabchess-game.pgn', pgnText),
                  copyVal: pgnText,
                },
                {
                  id: 'fen',
                  label: '.FEN',
                  action: () => downloadTextFile('arabchess-position.fen', displayedFen),
                  copyVal: displayedFen,
                },
                {
                  id: 'json',
                  label: '.JSON',
                  action: () =>
                    downloadTextFile(
                      'arabchess-game.json',
                      buildJsonExport(pgnText, displayedFen, moves),
                      'application/json'
                    ),
                  copyVal: buildJsonExport(pgnText, displayedFen, moves),
                },
                {
                  id: 'txt',
                  label: '.TXT',
                  action: () =>
                    downloadTextFile(
                      'arabchess-game.txt',
                      buildTxtTranscript(pgnText, displayedFen, moves)
                    ),
                  copyVal: buildTxtTranscript(pgnText, displayedFen, moves),
                },
              ].map((fmt) => (
                <div key={fmt.id} className="flex rounded overflow-hidden border border-white/10">
                  <button
                    type="button"
                    onClick={fmt.action}
                    title={`Download ${fmt.label}`}
                    className="flex-1 py-1.5 bg-[#121218] hover:bg-[#16161c] text-[11px] font-mono font-bold text-[#e4e4e7] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>{fmt.label}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopy(fmt.id, fmt.copyVal)}
                    title={`Copy ${fmt.label}`}
                    className="px-1.5 bg-[#09090d] hover:bg-[#16161c] text-[#a1a1aa] hover:text-white cursor-pointer"
                  >
                    {copiedId === fmt.id ? (
                      <Check className="w-3 h-3 text-[#e4e4e7]" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleNewGame(playerColor === 'w' ? 'b' : 'w')}
                className="flex-1 py-2 rounded-md chess-btn-secondary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'مباراة جديدة (تبديل اللون)' : 'New Game (Swap Color)'}</span>
              </button>
              <button
                type="button"
                onClick={onChangeBot}
                className="py-2 px-3 rounded-md chess-btn-secondary text-xs font-bold cursor-pointer"
              >
                {isAr ? 'تغيير المنافس' : 'Change Bot'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Game Over Modal */}
      {gameOver && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4">
          <div className="bg-[#0d0d12] border border-white/10 rounded-xl max-w-sm w-full p-6 text-center space-y-4 shadow-2xl animate-board-pop">
            <div className="space-y-1">
              <Sparkles
                className={`w-10 h-10 mx-auto ${
                  gameOver.result === 'win'
                    ? 'text-[#e4e4e7]'
                    : gameOver.result === 'loss'
                    ? 'text-[#e06356]'
                    : 'text-[#f4f4f5]'
                }`}
              />
              <h2 className="text-2xl font-extrabold text-white">
                {gameOver.result === 'win'
                  ? isAr
                    ? 'انتصار رائع!'
                    : 'Victory!'
                  : gameOver.result === 'loss'
                  ? isAr
                    ? 'انتهت المباراة'
                    : 'Game Over'
                  : isAr
                  ? 'تعادل!'
                  : 'Draw!'}
              </h2>
              <p className="text-sm text-[#a1a1aa]">
                {isAr ? gameOver.reasonAr : gameOver.reasonEn}
              </p>
            </div>

            <div className="bg-[#09090d] rounded-lg py-3 px-4 flex items-center justify-around tabular-nums">
              <div>
                <div className="text-xs text-[#a1a1aa]">{isAr ? 'تقييمك الحالي' : 'Your Rating'}</div>
                <div className="text-xl font-mono font-bold text-white">
                  {profile.ratings[timeControl.category]}
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-[#a1a1aa]">{isAr ? 'حالة المباراة' : 'Match Type'}</div>
                <div className="text-sm font-extrabold text-[#a1a1aa]">
                  {isAr ? 'غير مصنّفة (أونلاين فقط)' : 'Unrated (Online only)'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onReviewGame(chessRef.current.pgn())}
                className="w-full py-3 rounded-md chess-btn-primary font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <BarChart3 className="w-4 h-4" />
                <span>{isAr ? 'مراجعة المباراة 2.0' : 'Game Review 2.0'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowVideoModal(true)}
                className="w-full py-3 rounded-md bg-[#1baca6] hover:bg-[#199e99] text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
              >
                <Film className="w-4 h-4" />
                <span>{isAr ? 'تصميم فيديو فانك أسطوري' : 'Create Phonk Video Edit'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleNewGame(playerColor)}
                className="w-full py-2.5 rounded-md chess-btn-secondary font-bold text-sm cursor-pointer"
              >
                {isAr ? 'العب مرة أخرى' : 'Play Again'}
              </button>
            </div>
          </div>
        </div>
      )}

      {gameOver && (
        <HighlightVideoModal
          open={showVideoModal}
          onClose={() => setShowVideoModal(false)}
          game={{
            pgn: chessRef.current.pgn(),
            playerName: profile.username,
            playerElo: profile.ratings[timeControl.category],
            opponentName: isAr ? bot.nameAr : bot.nameEn,
            opponentElo: bot.elo,
            opponentAvatarUrl: bot.avatarUrl,
            result: gameOver.result,
            reasonLabel: isAr ? gameOver.reasonAr : gameOver.reasonEn,
            ratingChange: gameOver.ratingChange,
            openingLabel: activeOpening
              ? isAr
                ? `${activeOpening.eco} · ${activeOpening.nameAr}`
                : `${activeOpening.eco} · ${activeOpening.nameEn}`
              : undefined,
            boardTheme: profile.preferences.boardTheme,
            flipped,
            lang,
            classificationsByPly: Object.fromEntries(
              moves.map((m) => [m.ply, m.classification])
            ),
          }}
        />
      )}
    </div>
  );
};
