import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, Square } from 'chess.js';
import { BoardArrow, BoardTheme, MoveClassification } from '../types/chess';
import { ChessPiece } from './ChessPieces';
import { CheckBadge, CLASSIFICATION_META, MoveBadge } from './MoveBadge';

const ChessBoard3D = lazy(() =>
  import('./ChessBoard3D').then((m) => ({ default: m.ChessBoard3D }))
);

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

function sqToCoords(sq: string, flipped: boolean): { x: number; y: number } {
  const fileIdx = FILES.indexOf(sq[0]);
  const rankIdx = RANKS.indexOf(sq[1]);
  const col = flipped ? 7 - fileIdx : fileIdx;
  const row = flipped ? 7 - rankIdx : rankIdx;
  return { x: col * 12.5 + 6.25, y: row * 12.5 + 6.25 };
}

interface ChessBoardProps {
  fen: string;
  flipped?: boolean;
  theme?: BoardTheme;
  showCoords?: boolean;
  interactive?: boolean;
  playerColor?: 'w' | 'b' | 'both';
  lastMove?: { from: string; to: string } | null;
  lastMoveBadge?: { square: string; classification: MoveClassification } | null;
  premove?: { from: string; to: string } | null;
  arrows?: BoardArrow[];
  showEvalBar?: boolean;
  evalCp?: number;
  mateIn?: number | null;
  lang?: 'ar' | 'en';
  pieceStyle?: '2d' | '3d';
  onMove?: (from: string, to: string, promotion?: string) => boolean;
  onPremove?: (from: string, to: string) => void;
  onClearPremove?: () => void;
}

const ChessBoardInner: React.FC<ChessBoardProps> = ({
  fen,
  flipped = false,
  theme = 'green',
  showCoords = true,
  interactive = true,
  playerColor = 'both',
  lastMove = null,
  lastMoveBadge = null,
  premove = null,
  arrows = [],
  showEvalBar = false,
  evalCp = 0,
  mateIn = null,
  lang = 'ar',
  pieceStyle = '2d',
  onMove,
  onPremove,
  onClearPremove,
}) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [promotionPending, setPromotionPending] = useState<{ from: string; to: string; color: 'w' | 'b' } | null>(null);
  const [userHighlights, setUserHighlights] = useState<Set<string>>(new Set());
  const [userArrows, setUserArrows] = useState<BoardArrow[]>([]);
  const [rightDragFrom, setRightDragFrom] = useState<string | null>(null);
  const [brilliantSettledKey, setBrilliantSettledKey] = useState<string | null>(null);

  const brilliantKey =
    lastMoveBadge?.classification === 'brilliant'
      ? `${lastMoveBadge.square}-${fen}`
      : null;

  useEffect(() => {
    if (!brilliantKey) {
      setBrilliantSettledKey(null);
      return;
    }
    setBrilliantSettledKey(null);
    const timer = window.setTimeout(() => {
      setBrilliantSettledKey(brilliantKey);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [brilliantKey]);

  const showBrilliantHero = Boolean(brilliantKey && brilliantSettledKey !== brilliantKey);
  const is3D = pieceStyle === '3d';

  const game = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalMovesForSelected = useMemo(() => {
    if (!selectedSq) return [];
    try {
      return game.moves({ square: selectedSq as Square, verbose: true });
    } catch {
      return [];
    }
  }, [game, selectedSq]);

  const legalTargetSet = useMemo(() => {
    return new Set(legalMovesForSelected.map((m) => m.to));
  }, [legalMovesForSelected]);

  const isCheckmate = useMemo(() => {
    try {
      return game.isCheckmate();
    } catch {
      return false;
    }
  }, [game]);

  const checkedKingSq = useMemo(() => {
    if (!game.inCheck() && !isCheckmate) return null;
    const turn = game.turn();
    const b = game.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [game, isCheckmate]);

  const isPlayerTurn = playerColor === 'both' || game.turn() === playerColor;

  const tryMove = (from: string, to: string) => {
    if (!interactive) return;

    // If opponent's turn, queue premove
    if (!isPlayerTurn && onPremove) {
      const piece = game.get(from as Square);
      if (piece && piece.color === playerColor && from !== to) {
        onPremove(from, to);
        setSelectedSq(null);
      }
      return;
    }

    const candidates = game.moves({ square: from as Square, verbose: true }).filter((m) => m.to === to);
    if (!candidates.length) {
      setSelectedSq(null);
      return;
    }

    const isPromotion = candidates.some((m) => Boolean(m.promotion));
    if (isPromotion) {
      setPromotionPending({ from, to, color: game.turn() });
      setSelectedSq(null);
      return;
    }

    const ok = onMove?.(from, to);
    if (ok !== false) {
      setUserHighlights(new Set());
      setUserArrows([]);
    }
    setSelectedSq(null);
  };

  const handleSquareClick = (sq: string) => {
    if (!interactive) return;
    if (userArrows.length || userHighlights.size) {
      setUserArrows([]);
      setUserHighlights(new Set());
    }

    const piece = game.get(sq as Square);

    if (selectedSq) {
      if (selectedSq === sq) {
        setSelectedSq(null);
        return;
      }
      if (legalTargetSet.has(sq as Square) || !isPlayerTurn) {
        tryMove(selectedSq, sq);
        return;
      }
      if (piece && (playerColor === 'both' || piece.color === playerColor)) {
        setSelectedSq(sq);
        return;
      }
      setSelectedSq(null);
      onClearPremove?.();
      return;
    }

    if (piece && (playerColor === 'both' || piece.color === playerColor)) {
      setSelectedSq(sq);
    } else if (premove) {
      onClearPremove?.();
    }
  };

  const handleContextDown = (e: React.MouseEvent, sq: string) => {
    if (e.button === 2) {
      e.preventDefault();
      setRightDragFrom(sq);
    }
  };

  const handleContextUp = (e: React.MouseEvent, sq: string) => {
    if (e.button === 2 && rightDragFrom) {
      e.preventDefault();
      if (rightDragFrom === sq) {
        setUserHighlights((prev) => {
          const next = new Set(prev);
          if (next.has(sq)) next.delete(sq);
          else next.add(sq);
          return next;
        });
      } else {
        setUserArrows((prev) => {
          const exists = prev.find((a) => a.from === rightDragFrom && a.to === sq);
          if (exists) return prev.filter((a) => !(a.from === rightDragFrom && a.to === sq));
          return [...prev, { from: rightDragFrom, to: sq, color: '#f5a623' }];
        });
      }
      setRightDragFrom(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, sq: string) => {
    if (!interactive) {
      e.preventDefault();
      return;
    }
    const piece = game.get(sq as Square);
    if (!piece || (playerColor !== 'both' && piece.color !== playerColor)) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', sq);
    e.dataTransfer.effectAllowed = 'move';
    setSelectedSq(sq);
  };

  const handleDrop = (e: React.DragEvent, sq: string) => {
    e.preventDefault();
    const from = e.dataTransfer.getData('text/plain') || selectedSq;
    if (from && from !== sq) {
      tryMove(from, sq);
    }
  };

  // Eval bar percentage for White (0 to 100%)
  const evalPercentWhite = useMemo(() => {
    if (mateIn !== null) return mateIn > 0 ? 100 : 0;
    const clamped = Math.max(-1000, Math.min(1000, evalCp));
    // Smooth sigmoid mapping matching Chess.com feel
    const pct = 50 + 50 * (2 / (1 + Math.exp(-0.0036 * clamped)) - 1);
    return Math.max(4, Math.min(96, pct));
  }, [evalCp, mateIn]);

  const evalText = useMemo(() => {
    if (mateIn !== null) return `M${Math.abs(mateIn)}`;
    return `${(Math.abs(evalCp) / 100).toFixed(1)}`;
  }, [evalCp, mateIn]);

  const whiteAdvantage = mateIn !== null ? mateIn > 0 : evalCp >= 0;

  const renderedRanks = flipped ? [...RANKS].reverse() : RANKS;
  const renderedFiles = flipped ? [...FILES].reverse() : FILES;
  const allArrows = [...arrows, ...userArrows];

  return (
    <div className="flex items-stretch gap-2 select-none w-full" dir="ltr">
      {showEvalBar && (
        <div
          className="relative w-6 sm:w-7 rounded-[4px] overflow-hidden bg-[#21201d] border border-black/40 shrink-0 flex flex-col"
          title={`Evaluation: ${evalCp >= 0 ? '+' : ''}${(evalCp / 100).toFixed(2)}`}
        >
          {/* Top portion (Black when unflipped) */}
          <div
            className="w-full transition-all duration-300 ease-out"
            style={{
              height: `${flipped ? evalPercentWhite : 100 - evalPercentWhite}%`,
              backgroundColor: flipped ? '#f2f1ed' : '#3a3733',
            }}
          />
          <div
            className="w-full flex-1 transition-all duration-300 ease-out"
            style={{
              backgroundColor: flipped ? '#3a3733' : '#f2f1ed',
            }}
          />
          <span
            className={`absolute left-0 right-0 text-center font-mono font-bold text-[9px] leading-none tabular-nums ${
              whiteAdvantage
                ? flipped
                  ? 'top-1.5 text-[#262522]'
                  : 'bottom-1.5 text-[#262522]'
                : flipped
                ? 'bottom-1.5 text-[#f2f1ed]'
                : 'top-1.5 text-[#f2f1ed]'
            }`}
          >
            {evalText}
          </span>
        </div>
      )}

      {is3D ? (
        <div className="flex-1 min-w-0">
          <Suspense
            fallback={
              <div className="w-full aspect-square rounded-2xl bg-[#08080b] border border-white/10 flex items-center justify-center text-xs font-bold text-zinc-400">
                {lang === 'ar' ? 'جارٍ تحميل الرقعة ثلاثية الأبعاد...' : 'Loading 3D Board...'}
              </div>
            }
          >
            <ChessBoard3D
              fen={fen}
              flipped={flipped}
              theme={theme}
              showCoords={showCoords}
              interactive={interactive}
              playerColor={playerColor}
              lastMove={lastMove}
              lastMoveBadge={lastMoveBadge}
              premove={premove}
              arrows={arrows}
              lang={lang}
              onMove={onMove}
              onPremove={onPremove}
              onClearPremove={onClearPremove}
            />
          </Suspense>
        </div>
      ) : (
      <div className="flex-1 min-w-0">
        <div
          ref={boardRef}
          onContextMenu={(e) => e.preventDefault()}
          className={`relative w-full aspect-square rounded-[4px] shadow-md sm:shadow-[0_8px_28px_rgba(0,0,0,0.45)] chess-board-${theme}`}
        >
          <div className={`grid grid-cols-8 grid-rows-8 w-full h-full rounded-[4px] ${is3D ? 'overflow-visible' : 'overflow-hidden'}`}>
          {renderedRanks.map((rank, rIdx) =>
            renderedFiles.map((file, fIdx) => {
              const sq = `${file}${rank}`;
              const fileIdx = FILES.indexOf(file);
              const rankIdx = RANKS.indexOf(rank);
              const isLight = (fileIdx + rankIdx) % 2 === 0;
              const piece = game.get(sq as Square);

              const isSelected = selectedSq === sq;
              const isLastFrom = lastMove?.from === sq;
              const isLastTo = lastMove?.to === sq;
              const isPremoveSq = premove?.from === sq || premove?.to === sq;
              const isLegal = legalTargetSet.has(sq as Square);
              const isCheck = checkedKingSq === sq;
              const isHighlighted = userHighlights.has(sq);

              const badgeHere =
                lastMoveBadge && lastMoveBadge.square === sq
                  ? lastMoveBadge.classification
                  : null;
              const badgeMeta = badgeHere ? CLASSIFICATION_META[badgeHere] : null;
              const originBadgeMeta =
                !badgeHere && lastMoveBadge && isLastFrom
                  ? CLASSIFICATION_META[lastMoveBadge.classification]
                  : null;

              let overlayColor = '';
              let overlayGlow = '';
              let overlayClass = '';
              if (isPremoveSq) {
                overlayColor = 'rgba(218, 66, 62, 0.52)';
              } else if (isCheck) {
                overlayColor = isCheckmate
                  ? 'rgba(239, 44, 44, 0.74)'
                  : 'rgba(239, 44, 44, 0.58)';
                overlayGlow =
                  '0 0 16px rgba(239, 44, 44, 0.62), inset 0 0 12px rgba(255, 118, 118, 0.45)';
                overlayClass = 'check-sq-pulse';
              } else if (badgeHere === 'brilliant') {
                overlayColor = showBrilliantHero
                  ? 'rgba(35, 229, 215, 0.72)'
                  : CLASSIFICATION_META.brilliant.squareTint;
                overlayGlow = showBrilliantHero
                  ? '0 0 22px rgba(35, 229, 215, 0.78), 0 0 36px rgba(255, 59, 127, 0.4), inset 0 0 14px rgba(170, 255, 250, 0.55)'
                  : CLASSIFICATION_META.brilliant.squareGlow;
                overlayClass = 'brilliant-sq-flash';
              } else if (badgeMeta) {
                overlayColor = badgeMeta.squareTint;
                overlayGlow = badgeMeta.squareGlow;
              } else if (originBadgeMeta && lastMoveBadge?.classification !== 'good') {
                overlayColor =
                  lastMoveBadge?.classification === 'brilliant'
                    ? 'rgba(35, 229, 215, 0.36)'
                    : lastMoveBadge?.classification === 'blunder'
                    ? 'rgba(239, 56, 56, 0.34)'
                    : lastMoveBadge?.classification === 'mistake'
                    ? 'rgba(242, 140, 40, 0.34)'
                    : lastMoveBadge?.classification === 'inaccuracy'
                    ? 'rgba(240, 190, 67, 0.32)'
                    : lastMoveBadge?.classification === 'great'
                    ? 'rgba(79, 163, 247, 0.32)'
                    : lastMoveBadge?.classification === 'best'
                    ? 'rgba(122, 209, 45, 0.32)'
                    : 'rgba(246, 246, 105, 0.36)';
              } else if (isHighlighted) {
                overlayColor = 'rgba(235, 97, 80, 0.55)';
              } else if (isSelected || isLastFrom || isLastTo) {
                overlayColor = 'rgba(246, 246, 105, 0.45)';
              }

              return (
                <button
                  key={sq}
                  type="button"
                  onClick={() => handleSquareClick(sq)}
                  onMouseDown={(e) => handleContextDown(e, sq)}
                  onMouseUp={(e) => handleContextUp(e, sq)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(e, sq)}
                  aria-label={sq}
                  style={{
                    backgroundColor: isLight ? 'var(--sq-light)' : 'var(--sq-dark)',
                  }}
                  className="relative flex items-center justify-center p-0 m-0 border-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#81b64c] focus-visible:z-20"
                >
                  {overlayColor && (
                    <span
                      className={`absolute inset-0 pointer-events-none ${overlayClass}`}
                      style={{
                        backgroundColor: overlayColor,
                        boxShadow: overlayGlow || undefined,
                      }}
                    />
                  )}

                  {/* Rank coordinate */}
                  {showCoords && fIdx === 0 && (
                    <span
                      className="absolute top-[2px] left-[3px] text-[9px] sm:text-[10px] font-bold leading-none pointer-events-none"
                      style={{ color: isLight ? 'var(--sq-dark)' : 'var(--sq-light)' }}
                    >
                      {rank}
                    </span>
                  )}

                  {/* File coordinate */}
                  {showCoords && rIdx === 7 && (
                    <span
                      className="absolute bottom-[2px] right-[3px] text-[9px] sm:text-[10px] font-bold leading-none pointer-events-none"
                      style={{ color: isLight ? 'var(--sq-dark)' : 'var(--sq-light)' }}
                    >
                      {file}
                    </span>
                  )}

                  {/* Legal move dot or capture ring */}
                  {isLegal && !piece && (
                    <span className="w-[30%] h-[30%] rounded-full bg-black/22 pointer-events-none z-10" />
                  )}
                  {isLegal && piece && (
                    <span className="absolute inset-[6%] rounded-full border-[5px] border-black/22 pointer-events-none z-10" />
                  )}

                  {/* Piece */}
                  {piece && (
                    <div
                      draggable={interactive && (playerColor === 'both' || piece.color === playerColor)}
                      onDragStart={(e) => handleDragStart(e, sq)}
                      className={`relative z-10 w-[86%] h-[86%] flex items-center justify-center transition-transform duration-100 active:scale-110 ${
                        is3D ? 'chess-piece-3d' : ''
                      }`}
                    >
                      {is3D && <span className="chess-piece-3d-shadow" />}
                      <ChessPiece color={piece.color} type={piece.type} />
                    </div>
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Unclipped Check / Checkmate King Corner Badge */}
        {checkedKingSq && (!lastMoveBadge || lastMoveBadge.square !== checkedKingSq) && (() => {
          const fileIdx = FILES.indexOf(checkedKingSq[0]);
          const rankIdx = RANKS.indexOf(checkedKingSq[1]);
          if (fileIdx < 0 || rankIdx < 0) return null;
          const col = flipped ? 7 - fileIdx : fileIdx;
          const row = flipped ? 7 - rankIdx : rankIdx;
          const leftPct = (col + 1) * 12.5 - 2.6;
          const topPct = row * 12.5 - 2.6;
          return (
            <div
              key={`check-badge-${checkedKingSq}-${isCheckmate ? 'm' : 'c'}-${fen}`}
              style={{
                left: `${Math.max(0.2, Math.min(94.6, leftPct))}%`,
                top: `${Math.max(0.2, Math.min(94.6, topPct))}%`,
                width: '5.2%',
                height: '5.2%',
              }}
              className="absolute z-30 pointer-events-none animate-board-pop"
            >
              <CheckBadge isMate={isCheckmate} />
            </div>
          );
        })()}

        {/* Unclipped Classification Badge & Brilliant !! Hero Animation Layer */}
        {lastMoveBadge && (() => {
          const sq = lastMoveBadge.square;
          const fileIdx = FILES.indexOf(sq[0]);
          const rankIdx = RANKS.indexOf(sq[1]);
          if (fileIdx < 0 || rankIdx < 0) return null;
          const col = flipped ? 7 - fileIdx : fileIdx;
          const row = flipped ? 7 - rankIdx : rankIdx;

          if (lastMoveBadge.classification === 'brilliant' && showBrilliantHero) {
            const sqLeftPct = col * 12.5;
            const sqTopPct = row * 12.5;
            const pillNearTop = row === 0;
            const pillNearRight = col >= 6;
            const pillLabel = lang === 'ar' ? 'مدهشة!' : 'Brilliant!';
            return (
              <div
                key={`brilliant-hero-${sq}-${fen}`}
                style={{
                  left: `${sqLeftPct}%`,
                  top: `${sqTopPct}%`,
                  width: '12.5%',
                  height: '12.5%',
                }}
                className="absolute z-30 pointer-events-none flex items-center justify-center"
              >
                {/* Video-style dual cyan + magenta neon aura ring */}
                <span
                  className="absolute -inset-[18%] rounded-full border-[2.5px] border-[#23e5d7]/85 brilliant-hero-aura"
                  style={{
                    boxShadow:
                      '0 0 18px rgba(35, 229, 215, 0.72), 0 0 28px rgba(255, 59, 127, 0.55), inset 0 0 14px rgba(255, 59, 127, 0.38)',
                  }}
                />

                {/* Expanding teal pulse ring */}
                <span className="absolute inset-0 rounded-[2px] border-[3px] border-[#42f5d8]/90 brilliant-sq-ring" />

                {/* Sparkle dots */}
                <span className="absolute -top-1.5 -left-1 w-2 h-2 rounded-full bg-white shadow-[0_0_8px_#23e5d7] sparkle-burst" />
                <span className="absolute -bottom-1.5 -right-1 w-2 h-2 rounded-full bg-[#ff7bb0] shadow-[0_0_8px_#ff3b7f] sparkle-burst" />
                <span className="absolute top-[15%] -right-2 w-1.5 h-1.5 rounded-full bg-[#70fff9] shadow-[0_0_8px_#20c9be] sparkle-burst" />

                {/* Crisp white-rimmed cyan !! corner badge at top-right of hero */}
                <div
                  style={{
                    right: '-18%',
                    top: '-18%',
                    width: '44%',
                    height: '44%',
                  }}
                  className="absolute z-40 animate-board-pop"
                >
                  <MoveBadge classification="brilliant" size="sm" showTooltip={false} />
                </div>

                {/* Bold white !! glyph centered over the piece */}
                <svg
                  viewBox="0 0 64 64"
                  aria-hidden="true"
                  className="w-[62%] h-[62%] brilliant-center-glyph drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
                >
                  <g fill="#ffffff">
                    <path d="M16 11h10l-1.8 27h-6.4L16 11z" />
                    <circle cx="21" cy="46.5" r="4.8" />
                    <path d="M38 11h10l-1.8 27h-6.4L38 11z" />
                    <circle cx="43" cy="46.5" r="4.8" />
                  </g>
                </svg>

                {/* Crisp floating white speech pill callout ("مدهشة!" / "Brilliant!") */}
                <div
                  style={{
                    color: '#17a89f',
                    boxShadow: '0 4px 14px rgba(0, 0, 0, 0.34), 0 0 12px rgba(35, 229, 215, 0.35)',
                  }}
                  className={`absolute whitespace-nowrap rounded-full bg-white px-2.5 sm:px-3 py-0.5 sm:py-1 text-[11px] sm:text-[13px] font-extrabold leading-tight brilliant-pill-pop ${
                    pillNearTop ? 'top-[90%]' : '-top-[34%]'
                  } ${pillNearRight ? 'right-[-12%]' : 'left-[18%]'}`}
                >
                  {pillLabel}
                </div>
              </div>
            );
          }

          // Match reference video white-rimmed corner badge placement
          const leftPct = (col + 1) * 12.5 - 2.6;
          const topPct = row * 12.5 - 2.6;
          return (
            <div
              key={`corner-badge-${sq}-${lastMoveBadge.classification}-${fen}`}
              style={{
                left: `${Math.max(0.2, Math.min(94.6, leftPct))}%`,
                top: `${Math.max(0.2, Math.min(94.6, topPct))}%`,
                width: '5.2%',
                height: '5.2%',
              }}
              className="absolute z-30 pointer-events-none animate-board-pop"
            >
              <MoveBadge classification={lastMoveBadge.classification} size="sm" />
            </div>
          );
        })()}

        {/* SVG Tactical Arrows Layer */}
        {allArrows.length > 0 && (
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full pointer-events-none z-20"
            aria-hidden="true"
          >
            <defs>
              {allArrows.map((arrow, i) => (
                <marker
                  key={`m-${i}`}
                  id={`arrowhead-${i}`}
                  markerWidth="4"
                  markerHeight="4"
                  refX="2.5"
                  refY="2"
                  orient="auto"
                >
                  <polygon points="0 0, 4 2, 0 4" fill={arrow.color} />
                </marker>
              ))}
            </defs>
            {allArrows.map((arrow, i) => {
              const p1 = sqToCoords(arrow.from, flipped);
              const p2 = sqToCoords(arrow.to, flipped);
              const dx = p2.x - p1.x;
              const dy = p2.y - p1.y;
              const len = Math.hypot(dx, dy) || 1;
              const endX = p2.x - (dx / len) * 2.5;
              const endY = p2.y - (dy / len) * 2.5;
              return (
                <line
                  key={`a-${i}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={endX}
                  y2={endY}
                  stroke={arrow.color}
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  opacity="0.86"
                  markerEnd={`url(#arrowhead-${i})`}
                />
              );
            })}
          </svg>
        )}

        {/* Pawn Promotion Picker */}
        {promotionPending && (
          <div className="absolute inset-0 bg-black/55 z-40 flex items-center justify-center">
            <div className="bg-[#262522] border border-white/10 rounded-lg p-3 flex items-center gap-2 shadow-2xl">
              {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    onMove?.(promotionPending.from, promotionPending.to, promo);
                    setPromotionPending(null);
                  }}
                  className="w-14 h-14 bg-[#3d3a36] hover:bg-[#81b64c]/30 rounded-md p-1.5 transition-colors cursor-pointer"
                >
                  <ChessPiece color={promotionPending.color} type={promo} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      </div>
      )}
    </div>
  );
};

export const ChessBoard = React.memo(ChessBoardInner);

// Lightweight non-interactive board snapshot for Dashboard preview cards
export const MiniBoard: React.FC<{ fen: string; theme?: BoardTheme; flipped?: boolean }> = React.memo(({
  fen,
  theme = 'wood',
  flipped = false,
}) => {
  const game = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const renderedRanks = flipped ? [...RANKS].reverse() : RANKS;
  const renderedFiles = flipped ? [...FILES].reverse() : FILES;

  return (
    <div
      dir="ltr"
      className={`aspect-square w-full grid grid-cols-8 grid-rows-8 rounded-[3px] overflow-hidden chess-board-${theme}`}
    >
      {renderedRanks.map((rank) =>
        renderedFiles.map((file) => {
          const sq = `${file}${rank}` as Square;
          const isLight = (FILES.indexOf(file) + RANKS.indexOf(rank)) % 2 === 0;
          const piece = game.get(sq);
          return (
            <div
              key={sq}
              style={{ backgroundColor: isLight ? 'var(--sq-light)' : 'var(--sq-dark)' }}
              className="flex items-center justify-center"
            >
              {piece && (
                <div className="w-[88%] h-[88%]">
                  <ChessPiece color={piece.color} type={piece.type} />
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
});
