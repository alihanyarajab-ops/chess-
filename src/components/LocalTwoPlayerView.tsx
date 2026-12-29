import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Users,
  RotateCcw,
  Undo2,
  Flag,
  Handshake,
  RefreshCw,
  Box,
  BarChart3,
  Clock,
  Infinity as InfinityIcon,
  MessageSquareText,
  Sparkles,
} from 'lucide-react';
import { Language, MoveRecord, SavedGame, UserProfile } from '../types/chess';
import { detectOpening } from '../data/openings';
import { generateInstantCommentary } from '../engine/commentator';
import { stockfishService } from '../engine/stockfishService';
import { fastMaterialDelta, isMobileDevice } from '../utils/device';
import {
  playCaptureSound,
  playCastleSound,
  playCheckSound,
  playGameEndSound,
  playGameStartSound,
  playLowTimeSound,
  playMoveSound,
  playPromoteSound,
  unlockAudio,
} from '../utils/sound';
import { ChessBoard } from './ChessBoard';
import { FigurineMove } from './FigurineMove';

interface LocalTwoPlayerViewProps {
  profile: UserProfile;
  lang: Language;
  onUpdateProfile: (updater: (prev: UserProfile) => UserProfile) => void;
  onSaveGame: (game: SavedGame) => void;
  onReviewGame: (pgn: string) => void;
}

interface LocalTimePreset {
  id: string;
  labelAr: string;
  labelEn: string;
  initialSeconds: number;
  incrementSeconds: number;
  category: 'bullet' | 'blitz' | 'rapid';
}

const LOCAL_TIME_PRESETS: LocalTimePreset[] = [
  { id: 'unlimited', labelAr: 'بدون وقت', labelEn: 'Unlimited', initialSeconds: 0, incrementSeconds: 0, category: 'rapid' },
  { id: 'bullet-1-0', labelAr: '1+0', labelEn: '1+0', initialSeconds: 60, incrementSeconds: 0, category: 'bullet' },
  { id: 'blitz-3-0', labelAr: '3+0', labelEn: '3+0', initialSeconds: 180, incrementSeconds: 0, category: 'blitz' },
  { id: 'blitz-3-2', labelAr: '3+2', labelEn: '3+2', initialSeconds: 180, incrementSeconds: 2, category: 'blitz' },
  { id: 'blitz-5-0', labelAr: '5+0', labelEn: '5+0', initialSeconds: 300, incrementSeconds: 0, category: 'blitz' },
  { id: 'rapid-10-0', labelAr: '10+0', labelEn: '10+0', initialSeconds: 600, incrementSeconds: 0, category: 'rapid' },
  { id: 'rapid-15-10', labelAr: '15+10', labelEn: '15+10', initialSeconds: 900, incrementSeconds: 10, category: 'rapid' },
];

function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const LocalTwoPlayerView: React.FC<LocalTwoPlayerViewProps> = ({
  profile,
  lang,
  onUpdateProfile,
  onSaveGame,
  onReviewGame,
}) => {
  const isAr = lang === 'ar';
  const chessRef = useRef(new Chess());
  const gameSavedRef = useRef(false);
  const moveListRef = useRef<HTMLDivElement>(null);
  const evalReqIdRef = useRef(0);

  const [whiteName, setWhiteName] = useState(isAr ? 'اللاعب 1 (الأبيض)' : 'Player 1 (White)');
  const [blackName, setBlackName] = useState(isAr ? 'اللاعب 2 (الأسود)' : 'Player 2 (Black)');
  const [preset, setPreset] = useState<LocalTimePreset>(LOCAL_TIME_PRESETS[5]); // 10+0 default
  const [autoFlip, setAutoFlip] = useState(false);
  const [manualFlipped, setManualFlipped] = useState(false);
  const [showLiveEval, setShowLiveEval] = useState(false);

  const [fen, setFen] = useState(() => chessRef.current.fen());
  const [moves, setMoves] = useState<MoveRecord[]>([]);
  const [whiteTime, setWhiteTime] = useState(LOCAL_TIME_PRESETS[5].initialSeconds);
  const [blackTime, setBlackTime] = useState(LOCAL_TIME_PRESETS[5].initialSeconds);
  const [evalCp, setEvalCp] = useState(0);
  const [mateIn, setMateIn] = useState<number | null>(null);
  const [drawOfferedBy, setDrawOfferedBy] = useState<'w' | 'b' | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);

  const [gameOver, setGameOver] = useState<{
    result: 'win' | 'loss' | 'draw';
    winnerName?: string;
    reasonAr: string;
    reasonEn: string;
  } | null>(null);

  const [commentaryText, setCommentaryText] = useState(
    isAr
      ? 'مباراة محلية بين لاعبين على نفس الجهاز — حرك القطع وابدأ التحدي!'
      : 'Local 2-player match on the same device—make the first move!'
  );
  const [coachText, setCoachText] = useState(
    isAr
      ? 'بعد انتهاء المباراة يمكنك مراجعة كل نقلة بتحليل Stockfish 19 الكامل.'
      : 'Review every move with full Stockfish 19 analysis after the match.'
  );

  const activeTurn = chessRef.current.turn();
  const isUnlimited = preset.initialSeconds === 0;
  const effectiveFlipped = autoFlip ? activeTurn === 'b' : manualFlipped;
  const lastMove = moves.length > 0 ? moves[moves.length - 1] : null;
  const materialDelta = useMemo(() => fastMaterialDelta(fen), [fen]);

  useEffect(() => {
    const el = moveListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [moves.length]);

  const finishGame = useCallback(
    (
      result: 'win' | 'loss' | 'draw',
      reasonAr: string,
      reasonEn: string,
      winnerName?: string
    ) => {
      if (gameSavedRef.current) return;
      gameSavedRef.current = true;
      setGameOver({ result, reasonAr, reasonEn, winnerName });
      setDrawOfferedBy(null);
      setConfirmResign(false);
      playGameEndSound(result === 'win');

      const opening = detectOpening(chessRef.current.history());
      const pgn = chessRef.current.pgn();
      const whiteLabel = whiteName.trim() || (isAr ? 'الأبيض' : 'White');
      const blackLabel = blackName.trim() || (isAr ? 'الأسود' : 'Black');
      const header = [
        `[Event "Local 2-Player Match"]`,
        `[White "${whiteLabel}"]`,
        `[Black "${blackLabel}"]`,
        `[Result "${result === 'win' ? '1-0' : result === 'loss' ? '0-1' : '1/2-1/2'}"]`,
      ].join('\n');

      const saved: SavedGame = {
        id: `local-${Date.now()}`,
        date: new Date().toISOString(),
        opponentId: 'local-2p',
        opponentNameAr: `${whiteLabel} ضد ${blackLabel}`,
        opponentNameEn: `${whiteLabel} vs ${blackLabel}`,
        opponentElo: 1200,
        playerColor: 'w',
        result,
        resultReason: isAr ? reasonAr : reasonEn,
        timeControlId: preset.id,
        category: preset.category,
        ratingChange: 0,
        pgn: pgn ? `${header}\n\n${pgn}` : header,
        fen: chessRef.current.fen(),
        movesCount: chessRef.current.history().length,
        openingAr: opening?.nameAr,
        openingEn: opening?.nameEn,
      };
      onSaveGame(saved);
    },
    [blackName, isAr, onSaveGame, preset.category, preset.id, whiteName]
  );

  // Clock countdown
  useEffect(() => {
    if (isUnlimited || gameOver || moves.length === 0) return;
    const timer = window.setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteTime((prev) => {
          const next = prev - 1;
          if (next === 10) playLowTimeSound();
          if (next <= 0) {
            finishGame(
              'loss',
              `انتهى وقت ${whiteName} — فاز ${blackName}!`,
              `${whiteName} ran out of time — ${blackName} wins!`,
              blackName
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
              'win',
              `انتهى وقت ${blackName} — فاز ${whiteName}!`,
              `${blackName} ran out of time — ${whiteName} wins!`,
              whiteName
            );
            return 0;
          }
          return next;
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [blackName, finishGame, gameOver, isUnlimited, moves.length, whiteName]);

  // Optional live Stockfish eval bar (off by default for fair play)
  useEffect(() => {
    if (!showLiveEval) return;
    const reqId = ++evalReqIdRef.current;
    const mobile = isMobileDevice();
    void stockfishService
      .evaluate(fen, mobile ? 8 : 11, mobile ? 180 : 320)
      .then((res) => {
        if (evalReqIdRef.current !== reqId) return;
        setEvalCp(res.cp);
        setMateIn(res.mate);
      })
      .catch(() => {
        // Keep last eval
      });
  }, [fen, showLiveEval]);

  const resetMatch = useCallback(
    (nextPreset: LocalTimePreset = preset) => {
      chessRef.current = new Chess();
      gameSavedRef.current = false;
      setPreset(nextPreset);
      setFen(chessRef.current.fen());
      setMoves([]);
      setWhiteTime(nextPreset.initialSeconds);
      setBlackTime(nextPreset.initialSeconds);
      setEvalCp(0);
      setMateIn(null);
      setDrawOfferedBy(null);
      setConfirmResign(false);
      setGameOver(null);
      setManualFlipped(false);
      setCommentaryText(
        isAr
          ? 'مباراة جديدة جاهزة — دور الأبيض للبدء!'
          : 'New match ready—White to move!'
      );
      setCoachText(
        isAr
          ? 'يمكنك تفعيل "تدوير تلقائي" ليدور اللوح بعد كل نقلة نحو اللاعب التالي.'
          : 'Enable Auto-Flip so the board rotates to face each player automatically.'
      );
      playGameStartSound();
    },
    [isAr, preset]
  );

  const handleMove = (from: string, to: string, promotion?: string): boolean => {
    if (gameOver) return false;
    unlockAudio();
    const chess = chessRef.current;
    const fenBefore = chess.fen();

    let applied;
    try {
      applied = chess.move({ from, to, promotion });
    } catch {
      return false;
    }
    if (!applied) return false;

    const fenAfter = chess.fen();
    setFen(fenAfter);
    setDrawOfferedBy(null);
    setConfirmResign(false);

    if (!isUnlimited && preset.incrementSeconds > 0) {
      if (applied.color === 'w') {
        setWhiteTime((t) => t + preset.incrementSeconds);
      } else {
        setBlackTime((t) => t + preset.incrementSeconds);
      }
    }

    if (applied.promotion) playPromoteSound();
    else if (applied.san === 'O-O' || applied.san === 'O-O-O') playCastleSound();
    else if (chess.isCheck()) playCheckSound();
    else if (applied.captured) playCaptureSound();
    else playMoveSound();

    const ply = chess.history().length;
    const moveNumber = Math.ceil(ply / 2);
    const historySans = chess.history();
    const opening = detectOpening(historySans);

    const record: MoveRecord = {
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
      evalCp,
      mateIn,
      openingName: opening ? (isAr ? opening.nameAr : opening.nameEn) : undefined,
    };

    const nextMoves = [...moves, record];
    setMoves(nextMoves);

    const nlg = generateInstantCommentary({
      fenBefore,
      fenAfter,
      san: applied.san,
      piece: applied.piece,
      captured: applied.captured,
      color: applied.color,
      evalBeforeCp: evalCp,
      evalAfterCp: evalCp,
      mateIn: chess.isCheckmate() ? 0 : null,
      classification: chess.isCheckmate() ? 'great' : opening ? 'book' : 'good',
      openingNameAr: opening?.nameAr,
      openingNameEn: opening?.nameEn,
      moveNumber,
      style: profile.preferences.commentaryStyle,
    });
    setCommentaryText(isAr ? nlg.textAr : nlg.textEn);
    setCoachText(isAr ? nlg.coachAr : nlg.coachEn);

    if (chess.isCheckmate()) {
      const whiteWon = applied.color === 'w';
      finishGame(
        whiteWon ? 'win' : 'loss',
        `كش مات! فاز ${whiteWon ? whiteName : blackName}.`,
        `Checkmate! ${whiteWon ? whiteName : blackName} wins.`,
        whiteWon ? whiteName : blackName
      );
    } else if (chess.isStalemate()) {
      finishGame('draw', 'تعادل بسبب الحصر (Stalemate).', 'Draw by stalemate.');
    } else if (chess.isThreefoldRepetition()) {
      finishGame('draw', 'تعادل بتكرار الوضعية 3 مرات.', 'Draw by threefold repetition.');
    } else if (chess.isInsufficientMaterial()) {
      finishGame('draw', 'تعادل لعدم كفاية القطع.', 'Draw by insufficient material.');
    } else if (chess.isDraw()) {
      finishGame('draw', 'تعادل بقاعدة الـ 50 نقلة.', 'Draw by 50-move rule.');
    }

    return true;
  };

  const handleUndo = () => {
    if (moves.length === 0 || gameOver) return;
    chessRef.current.undo();
    const nextMoves = moves.slice(0, -1);
    setMoves(nextMoves);
    setFen(chessRef.current.fen());
    setDrawOfferedBy(null);
    setConfirmResign(false);
    setCommentaryText(
      isAr ? 'تم التراجع عن آخر نقلة.' : 'Last move taken back.'
    );
  };

  const handleResign = () => {
    if (gameOver) return;
    const loserIsWhite = activeTurn === 'w';
    finishGame(
      loserIsWhite ? 'loss' : 'win',
      `انسحب ${loserIsWhite ? whiteName : blackName} — فاز ${loserIsWhite ? blackName : whiteName}.`,
      `${loserIsWhite ? whiteName : blackName} resigned — ${loserIsWhite ? blackName : whiteName} wins.`,
      loserIsWhite ? blackName : whiteName
    );
  };

  const handleReviewCurrent = () => {
    const pgn = chessRef.current.pgn();
    const whiteLabel = whiteName.trim() || (isAr ? 'الأبيض' : 'White');
    const blackLabel = blackName.trim() || (isAr ? 'الأسود' : 'Black');
    const header = [
      `[Event "Local 2-Player Match"]`,
      `[White "${whiteLabel}"]`,
      `[Black "${blackLabel}"]`,
    ].join('\n');
    onReviewGame(pgn ? `${header}\n\n${pgn}` : header);
  };

  const movePairs = useMemo(() => {
    const rows: Array<{ num: number; w?: MoveRecord; b?: MoveRecord }> = [];
    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        num: Math.floor(i / 2) + 1,
        w: moves[i],
        b: moves[i + 1],
      });
    }
    return rows;
  }, [moves]);

  const topIsWhite = effectiveFlipped;
  const topName = topIsWhite ? whiteName : blackName;
  const bottomName = topIsWhite ? blackName : whiteName;
  const topTime = topIsWhite ? whiteTime : blackTime;
  const bottomTime = topIsWhite ? blackTime : whiteTime;
  const topActive = !gameOver && activeTurn === (topIsWhite ? 'w' : 'b');
  const bottomActive = !gameOver && activeTurn === (topIsWhite ? 'b' : 'w');
  const topMaterial = topIsWhite
    ? materialDelta > 0 ? `+${materialDelta}` : ''
    : materialDelta < 0 ? `+${Math.abs(materialDelta)}` : '';
  const bottomMaterial = topIsWhite
    ? materialDelta < 0 ? `+${Math.abs(materialDelta)}` : ''
    : materialDelta > 0 ? `+${materialDelta}` : '';

  return (
    <div className="w-full max-w-[1240px] mx-auto px-3 sm:px-5 py-4 pb-24 lg:pb-8 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-[#e4e4e7]" />
            <span>{isAr ? 'لعب ضد بعض (لاعبان على نفس الجهاز)' : 'Pass & Play (2 Players Local)'}</span>
          </h1>
          <p className="text-xs text-[#a1a1aa]">
            {isAr
              ? 'العب مع صديقك وجهاً لوجه على نفس الهاتف أو الكمبيوتر — تعليق كتابي فوري مع تحليل بعد المباراة.'
              : 'Play face-to-face on the same device with text commentary and post-game Stockfish review.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setAutoFlip((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
              autoFlip
                ? 'bg-[#e4e4e7]/20 border-[#e4e4e7]/50 text-[#ffffff]'
                : 'bg-[#0d0d12] border-white/10 text-[#a1a1aa]'
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{isAr ? (autoFlip ? 'تدوير تلقائي: مفعّل' : 'تدوير تلقائي: مغلق') : autoFlip ? 'Auto-Flip: ON' : 'Auto-Flip: OFF'}</span>
          </button>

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
            className={`px-3 py-1.5 rounded-md text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
              profile.preferences.pieceStyle === '3d'
                ? 'bg-[#1baca6]/20 border-[#1baca6]/60 text-[#5eead4]'
                : 'bg-[#0d0d12] border-white/10 text-[#a1a1aa]'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{profile.preferences.pieceStyle === '3d' ? '3D' : '2D'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLiveEval((v) => !v)}
            className={`px-3 py-1.5 rounded-md text-xs font-bold border flex items-center gap-1.5 cursor-pointer ${
              showLiveEval
                ? 'bg-[#5fa4c7]/20 border-[#5fa4c7]/60 text-[#9ed8f5]'
                : 'bg-[#0d0d12] border-white/10 text-[#a1a1aa]'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>{isAr ? 'شريط التقييم' : 'Eval Bar'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Board Column */}
        <div className="lg:col-span-7 space-y-2 max-w-[600px] mx-auto w-full">
          {/* Top Player Strip */}
          <div className="flex items-center justify-between gap-2 bg-[#0d0d12] rounded-lg px-3 py-2 border border-white/5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-7 h-7 rounded-md border flex items-center justify-center font-extrabold text-xs shrink-0 ${
                  topIsWhite
                    ? 'bg-[#f2f1ed] text-[#09090d] border-white/30'
                    : 'bg-[#1a1917] text-[#f0efe9] border-white/20'
                }`}
              >
                {topIsWhite ? 'W' : 'B'}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate flex items-center gap-2">
                  <span>{topName}</span>
                  {topMaterial && (
                    <span className="text-xs font-mono text-[#e4e4e7]">{topMaterial}</span>
                  )}
                  {topActive && (
                    <span className="w-2 h-2 rounded-full bg-[#e4e4e7] shrink-0" />
                  )}
                </div>
              </div>
            </div>
            <div
              className={`px-3 py-1 rounded font-mono text-base font-extrabold tabular-nums flex items-center gap-1 ${
                topActive
                  ? topTime <= 15 && !isUnlimited
                    ? 'bg-[#ca3431] text-white'
                    : 'bg-[#f2f1ed] text-[#09090d]'
                  : 'bg-[#121218] text-[#a1a1aa]'
              }`}
            >
              {isUnlimited ? <InfinityIcon className="w-4 h-4" /> : formatClock(topTime)}
            </div>
          </div>

          <ChessBoard
            fen={fen}
            flipped={effectiveFlipped}
            theme={profile.preferences.boardTheme}
            pieceStyle={profile.preferences.pieceStyle || '2d'}
            showCoords={profile.preferences.showCoords}
            showEvalBar={showLiveEval}
            evalCp={evalCp}
            mateIn={mateIn}
            interactive={!gameOver}
            playerColor="both"
            lastMove={lastMove ? { from: lastMove.from, to: lastMove.to } : null}
            onMove={handleMove}
            lang={lang}
          />

          {/* Bottom Player Strip */}
          <div className="flex items-center justify-between gap-2 bg-[#0d0d12] rounded-lg px-3 py-2 border border-white/5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`w-7 h-7 rounded-md border flex items-center justify-center font-extrabold text-xs shrink-0 ${
                  !topIsWhite
                    ? 'bg-[#f2f1ed] text-[#09090d] border-white/30'
                    : 'bg-[#1a1917] text-[#f0efe9] border-white/20'
                }`}
              >
                {!topIsWhite ? 'W' : 'B'}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate flex items-center gap-2">
                  <span>{bottomName}</span>
                  {bottomMaterial && (
                    <span className="text-xs font-mono text-[#e4e4e7]">{bottomMaterial}</span>
                  )}
                  {bottomActive && (
                    <span className="w-2 h-2 rounded-full bg-[#e4e4e7] shrink-0" />
                  )}
                </div>
              </div>
            </div>
            <div
              className={`px-3 py-1 rounded font-mono text-base font-extrabold tabular-nums flex items-center gap-1 ${
                bottomActive
                  ? bottomTime <= 15 && !isUnlimited
                    ? 'bg-[#ca3431] text-white'
                    : 'bg-[#f2f1ed] text-[#09090d]'
                  : 'bg-[#121218] text-[#a1a1aa]'
              }`}
            >
              {isUnlimited ? <InfinityIcon className="w-4 h-4" /> : formatClock(bottomTime)}
            </div>
          </div>
        </div>

        {/* Right Panel: Setup, Text Commentary, Controls, Moves */}
        <div className="lg:col-span-5 space-y-3">
          {/* Player Names & Time Control Setup */}
          <div className="bg-[#0d0d12] rounded-lg p-3.5 border border-white/5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-[#a1a1aa]">
                  {isAr ? 'الأبيض' : 'White'}
                </span>
                <input
                  type="text"
                  value={whiteName}
                  onChange={(e) => setWhiteName(e.target.value)}
                  maxLength={28}
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#1d1c1a] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-[#e4e4e7]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-[#a1a1aa]">
                  {isAr ? 'الأسود' : 'Black'}
                </span>
                <input
                  type="text"
                  value={blackName}
                  onChange={(e) => setBlackName(e.target.value)}
                  maxLength={28}
                  className="w-full px-2.5 py-1.5 rounded-md bg-[#1d1c1a] border border-white/10 text-xs font-bold text-white focus:outline-none focus:border-[#e4e4e7]"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#a1a1aa] flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{isAr ? 'وقت المباراة (يبدأ عند التغيير)' : 'Time Control'}</span>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 lg:grid-cols-4 gap-1.5">
                {LOCAL_TIME_PRESETS.map((tc) => {
                  const active = preset.id === tc.id;
                  return (
                    <button
                      key={tc.id}
                      type="button"
                      onClick={() => resetMatch(tc)}
                      className={`py-1.5 px-1.5 rounded text-[11px] font-bold border cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#e4e4e7]/25 border-[#e4e4e7] text-white'
                          : 'bg-[#1d1c1a] border-white/5 text-[#a1a1aa] hover:text-white'
                      }`}
                    >
                      {isAr ? tc.labelAr : tc.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Written Commentary Box */}
          <div className="bg-[#0d0d12] rounded-lg p-3.5 border border-white/5 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-extrabold text-white flex items-center gap-2">
                <MessageSquareText className="w-4 h-4 text-[#e4e4e7]" />
                <span>{isAr ? 'التعليق الكتابي المباشر' : 'Live Text Commentary'}</span>
              </div>
              <span className="text-[11px] font-bold text-[#a1a1aa]">
                {activeTurn === 'w'
                  ? isAr ? `دور: ${whiteName}` : `Turn: ${whiteName}`
                  : isAr ? `دور: ${blackName}` : `Turn: ${blackName}`}
              </span>
            </div>
            <div className="bg-[#09090d] rounded-md p-3 h-[96px] overflow-y-auto overscroll-contain space-y-1 border border-white/5">
              <p className="text-[13px] font-semibold text-[#f5f3ee] leading-relaxed">{commentaryText}</p>
              <p className="text-xs text-[#c4b078]">{coachText}</p>
            </div>
          </div>

          {/* Game Over Banner */}
          {gameOver && (
            <div className="bg-[#25301f] rounded-lg p-4 border border-[#e4e4e7]/50 space-y-3">
              <div>
                <div className="text-base font-extrabold text-white">
                  {gameOver.result === 'draw'
                    ? isAr ? 'انتهت المباراة بالتعادل' : 'Game Drawn'
                    : isAr
                    ? `فاز ${gameOver.winnerName}!`
                    : `${gameOver.winnerName} Wins!`}
                </div>
                <p className="text-xs text-[#c8e0a8]">
                  {isAr ? gameOver.reasonAr : gameOver.reasonEn}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => resetMatch(preset)}
                  className="py-2.5 rounded-md chess-btn-primary text-xs font-extrabold cursor-pointer"
                >
                  {isAr ? 'مباراة جديدة' : 'Rematch'}
                </button>
                <button
                  type="button"
                  onClick={handleReviewCurrent}
                  className="py-2.5 rounded-md chess-btn-secondary text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#26c2a3]" />
                  <span>{isAr ? 'مراجعة وتحليل' : 'Game Review'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Action Controls */}
          {!gameOver && (
            <div className="space-y-2">
              {drawOfferedBy && (
                <div className="bg-[#16161c] rounded-lg p-3 border border-[#f4f4f5]/40 flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">
                    {isAr
                      ? `${drawOfferedBy === 'w' ? whiteName : blackName} يعرض التعادل`
                      : `${drawOfferedBy === 'w' ? whiteName : blackName} offers a draw`}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        finishGame('draw', 'اتفق اللاعبان على التعادل.', 'Draw by mutual agreement.')
                      }
                      className="px-3 py-1 rounded bg-[#e4e4e7] text-[#09090b] text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'قبول' : 'Accept'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawOfferedBy(null)}
                      className="px-3 py-1 rounded bg-[#0d0d12] text-[#a1a1aa] text-xs font-bold cursor-pointer"
                    >
                      {isAr ? 'رفض' : 'Decline'}
                    </button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={() => setManualFlipped((f) => !f)}
                  disabled={autoFlip}
                  className="py-2 px-2 rounded-md chess-btn-secondary text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'اقلب' : 'Flip'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={moves.length === 0}
                  className="py-2 px-2 rounded-md chess-btn-secondary text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تراجع' : 'Undo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawOfferedBy(activeTurn)}
                  disabled={moves.length < 2}
                  className="py-2 px-2 rounded-md chess-btn-secondary text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تعادل' : 'Draw'}</span>
                </button>
                {confirmResign ? (
                  <button
                    type="button"
                    onClick={handleResign}
                    className="py-2 px-2 rounded-md bg-[#ca3431] hover:bg-[#e0423f] text-white text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <span>{isAr ? 'تأكيد!' : 'Confirm!'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmResign(true)}
                    disabled={moves.length === 0}
                    className="py-2 px-2 rounded-md chess-btn-secondary text-[11px] font-bold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-40"
                  >
                    <Flag className="w-3.5 h-3.5 text-[#e06356]" />
                    <span>{isAr ? 'انسحاب' : 'Resign'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Move List */}
          <div className="bg-[#0d0d12] rounded-lg border border-white/5 overflow-hidden">
            <div className="px-3.5 py-2 border-b border-white/5 flex items-center justify-between">
              <span className="text-sm font-extrabold text-white">
                {isAr ? 'سجل النقلات' : 'Move List'}
              </span>
              <div className="flex items-center gap-2">
                {moves.length > 0 && (
                  <button
                    type="button"
                    onClick={handleReviewCurrent}
                    className="text-[11px] font-bold text-[#26c2a3] hover:underline cursor-pointer"
                  >
                    {isAr ? 'تحليل الآن' : 'Analyze'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetMatch(preset)}
                  className="text-[11px] font-bold text-[#a1a1aa] hover:text-white cursor-pointer"
                >
                  {isAr ? 'إعادة' : 'Reset'}
                </button>
              </div>
            </div>
            <div
              ref={moveListRef}
              dir="ltr"
              className="max-h-[210px] min-h-[110px] overflow-y-auto overscroll-contain bg-[#0d0d12]"
            >
              {movePairs.length === 0 ? (
                <div className="py-9 text-center text-xs text-[#a1a1aa]" dir={isAr ? 'rtl' : 'ltr'}>
                  {isAr ? 'ابدأ بتحريك أي قطعة للأبيض...' : 'Move a White piece to start...'}
                </div>
              ) : (
                movePairs.map((pair, idx) => (
                  <div
                    key={pair.num}
                    className={`grid grid-cols-[38px_1fr_1fr] items-center text-[13px] ${
                      idx % 2 === 0 ? 'bg-[#14141b]' : 'bg-[#0d0d12]'
                    }`}
                  >
                    <span className="text-center text-[#8e8a84] font-semibold text-[12px] py-1.5 tabular-nums select-none">
                      {pair.num}.
                    </span>
                    <div className="px-2 py-1 text-[#f0efe9] font-semibold">
                      {pair.w && <FigurineMove san={pair.w.san} active={pair.w.ply === moves.length} />}
                    </div>
                    <div className="px-2 py-1 text-[#f0efe9] font-semibold">
                      {pair.b && <FigurineMove san={pair.b.san} active={pair.b.ply === moves.length} />}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
