import { Chess, Move, PieceSymbol, Square } from 'chess.js';
import { EngineEvalResult } from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 335,
  r: 500,
  q: 920,
  k: 20000,
};

// Piece-square tables from White's perspective (rank 8 at index 0, rank 1 at index 7)
const PST_PAWN = [
  0, 0, 0, 0, 0, 0, 0, 0,
  56, 56, 58, 60, 60, 58, 56, 56,
  14, 16, 26, 36, 36, 26, 16, 14,
  6, 8, 16, 32, 32, 16, 8, 6,
  0, 2, 8, 28, 28, 8, 2, 0,
  4, -4, -6, 6, 6, -6, -4, 4,
  6, 10, 10, -20, -20, 10, 10, 6,
  0, 0, 0, 0, 0, 0, 0, 0,
];

const PST_KNIGHT = [
  -50, -40, -30, -30, -30, -30, -40, -50,
  -40, -20, 0, 6, 6, 0, -20, -40,
  -30, 6, 16, 20, 20, 16, 6, -30,
  -30, 8, 20, 28, 28, 20, 8, -30,
  -30, 6, 20, 28, 28, 20, 6, -30,
  -30, 8, 16, 20, 20, 16, 8, -30,
  -40, -20, 0, 6, 6, 0, -20, -40,
  -50, -40, -30, -30, -30, -30, -40, -50,
];

const PST_BISHOP = [
  -20, -10, -10, -10, -10, -10, -10, -20,
  -10, 6, 0, 0, 0, 0, 6, -10,
  -10, 10, 12, 14, 14, 12, 10, -10,
  -10, 2, 14, 18, 18, 14, 2, -10,
  -10, 8, 12, 18, 18, 12, 8, -10,
  -10, 12, 12, 12, 12, 12, 12, -10,
  -10, 8, 0, 0, 0, 0, 8, -10,
  -20, -10, -10, -10, -10, -10, -10, -20,
];

const PST_ROOK = [
  2, 4, 6, 10, 10, 6, 4, 2,
  12, 18, 18, 20, 20, 18, 18, 12,
  -4, 0, 0, 2, 2, 0, 0, -4,
  -4, 0, 0, 2, 2, 0, 0, -4,
  -4, 0, 0, 2, 2, 0, 0, -4,
  -4, 0, 0, 2, 2, 0, 0, -4,
  -4, 0, 0, 2, 2, 0, 0, -4,
  0, 0, 6, 10, 10, 6, 0, 0,
];

const PST_QUEEN = [
  -20, -10, -10, -5, -5, -10, -10, -20,
  -10, 0, 2, 2, 2, 2, 0, -10,
  -10, 2, 6, 6, 6, 6, 2, -10,
  -5, 0, 6, 8, 8, 6, 0, -5,
  0, 0, 6, 8, 8, 6, 0, -5,
  -10, 6, 6, 6, 6, 6, 0, -10,
  -10, 0, 6, 0, 0, 0, 0, -10,
  -20, -10, -10, -5, -5, -10, -10, -20,
];

const PST_KING_MID = [
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -30, -40, -40, -50, -50, -40, -40, -30,
  -20, -30, -30, -40, -40, -30, -30, -20,
  -10, -20, -20, -20, -20, -20, -20, -10,
  20, 20, 0, 0, 0, 0, 20, 20,
  22, 34, 14, 0, 0, 14, 34, 22,
];

const PST_KING_END = [
  -50, -40, -30, -20, -20, -30, -40, -50,
  -30, -20, -10, 0, 0, -10, -20, -30,
  -30, -10, 22, 32, 32, 22, -10, -30,
  -30, -10, 32, 44, 44, 32, -10, -30,
  -30, -10, 32, 44, 44, 32, -10, -30,
  -30, -10, 22, 32, 32, 22, -10, -30,
  -30, -30, 0, 0, 0, 0, -30, -30,
  -50, -30, -30, -30, -30, -30, -30, -50,
];

const PASSED_PAWN_BONUS = [0, 10, 16, 28, 48, 82, 128, 0];

function pstIndex(row: number, col: number, color: 'w' | 'b'): number {
  const r = color === 'w' ? row : 7 - row;
  return r * 8 + col;
}

/**
 * Rich positional static evaluator with:
 * - Tapered middlegame/endgame king interpolation
 * - Bishop pair bonus
 * - Passed, doubled & isolated pawn structure
 * - Rook on open / semi-open file & 7th rank
 * - Middlegame castled king pawn shield
 * - Central piece activity
 */
export function evaluateBoardStatic(game: Chess, skipGameOverCheck = false): number {
  if (!skipGameOverCheck) {
    if (game.isCheckmate()) {
      return game.turn() === 'w' ? -99000 : 99000;
    }
    if (game.isStalemate() || game.isInsufficientMaterial()) {
      return 0;
    }
  }

  const board = game.board();
  let nonPawnMaterial = 0;
  let wb = 0;
  let bb = 0;
  let wkPos: [number, number] | null = null;
  let bkPos: [number, number] | null = null;
  const wPawnsPerFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const bPawnsPerFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const wPawnRows: number[] = [];
  const bPawnRows: number[] = [];
  const rooks: Array<{ r: number; c: number; color: 'w' | 'b' }> = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if (piece.type !== 'p' && piece.type !== 'k') {
        nonPawnMaterial += PIECE_VALUES[piece.type];
      }
      if (piece.type === 'b') {
        if (piece.color === 'w') wb++;
        else bb++;
      } else if (piece.type === 'p') {
        if (piece.color === 'w') {
          wPawnsPerFile[c]++;
          wPawnRows.push(r * 8 + c);
        } else {
          bPawnsPerFile[c]++;
          bPawnRows.push(r * 8 + c);
        }
      } else if (piece.type === 'k') {
        if (piece.color === 'w') wkPos = [r, c];
        else bkPos = [r, c];
      } else if (piece.type === 'r') {
        rooks.push({ r, c, color: piece.color });
      }
    }
  }

  // Smooth endgame phase 0 (opening) -> 1 (pure endgame)
  const egPhase = Math.max(0, Math.min(1, (5400 - nonPawnMaterial) / 3800));
  const mgPhase = 1 - egPhase;

  let score = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      const idx = pstIndex(r, c, piece.color);
      let val = PIECE_VALUES[piece.type];
      switch (piece.type) {
        case 'p':
          val += PST_PAWN[idx];
          break;
        case 'n':
          val += PST_KNIGHT[idx];
          break;
        case 'b':
          val += PST_BISHOP[idx];
          break;
        case 'r':
          val += PST_ROOK[idx];
          break;
        case 'q':
          val += PST_QUEEN[idx];
          break;
        case 'k':
          val += Math.round(PST_KING_MID[idx] * mgPhase + PST_KING_END[idx] * egPhase);
          break;
      }
      score += piece.color === 'w' ? val : -val;
    }
  }

  // Bishop pair bonus
  if (wb >= 2) score += 38;
  if (bb >= 2) score -= 38;

  // Pawn structure: doubled & isolated penalties
  for (let f = 0; f < 8; f++) {
    if (wPawnsPerFile[f] > 1) score -= 14 * (wPawnsPerFile[f] - 1);
    if (bPawnsPerFile[f] > 1) score += 14 * (bPawnsPerFile[f] - 1);
    const wLeft = f > 0 ? wPawnsPerFile[f - 1] : 0;
    const wRight = f < 7 ? wPawnsPerFile[f + 1] : 0;
    if (wPawnsPerFile[f] > 0 && wLeft === 0 && wRight === 0) score -= 12;
    const bLeft = f > 0 ? bPawnsPerFile[f - 1] : 0;
    const bRight = f < 7 ? bPawnsPerFile[f + 1] : 0;
    if (bPawnsPerFile[f] > 0 && bLeft === 0 && bRight === 0) score += 12;
  }

  // Passed pawns (huge bonus scaling in endgames)
  const ppScale = 0.75 + egPhase * 0.75;
  for (const rc of wPawnRows) {
    const pr = Math.floor(rc / 8);
    const pc = rc % 8;
    let blockedByEnemyPawn = false;
    for (const brc of bPawnRows) {
      const br = Math.floor(brc / 8);
      const bc = brc % 8;
      if (Math.abs(bc - pc) <= 1 && br < pr) {
        blockedByEnemyPawn = true;
        break;
      }
    }
    if (!blockedByEnemyPawn) {
      const adv = 7 - pr;
      score += Math.round(PASSED_PAWN_BONUS[adv] * ppScale);
    }
  }
  for (const rc of bPawnRows) {
    const pr = Math.floor(rc / 8);
    const pc = rc % 8;
    let blockedByEnemyPawn = false;
    for (const wrc of wPawnRows) {
      const wr = Math.floor(wrc / 8);
      const wc = wrc % 8;
      if (Math.abs(wc - pc) <= 1 && wr > pr) {
        blockedByEnemyPawn = true;
        break;
      }
    }
    if (!blockedByEnemyPawn) {
      score -= Math.round(PASSED_PAWN_BONUS[pr] * ppScale);
    }
  }

  // Rooks on open / semi-open files & 7th rank
  for (const rk of rooks) {
    const ownPawns = rk.color === 'w' ? wPawnsPerFile[rk.c] : bPawnsPerFile[rk.c];
    const enemyPawns = rk.color === 'w' ? bPawnsPerFile[rk.c] : wPawnsPerFile[rk.c];
    let rBonus = 0;
    if (ownPawns === 0 && enemyPawns === 0) rBonus += 22;
    else if (ownPawns === 0) rBonus += 11;
    if ((rk.color === 'w' && rk.r === 1) || (rk.color === 'b' && rk.r === 6)) {
      rBonus += 20;
    }
    score += rk.color === 'w' ? rBonus : -rBonus;
  }

  // Middlegame king pawn shield
  if (mgPhase > 0.25) {
    if (wkPos && wkPos[0] >= 6 && (wkPos[1] <= 2 || wkPos[1] >= 5)) {
      let shield = 0;
      for (let dc = -1; dc <= 1; dc++) {
        const sc = wkPos[1] + dc;
        if (sc < 0 || sc > 7) continue;
        const p1 = board[wkPos[0] - 1]?.[sc];
        const p2 = board[wkPos[0] - 2]?.[sc];
        if (p1?.type === 'p' && p1.color === 'w') shield += 12;
        else if (p2?.type === 'p' && p2.color === 'w') shield += 6;
      }
      score += Math.round(shield * mgPhase);
    }
    if (bkPos && bkPos[0] <= 1 && (bkPos[1] <= 2 || bkPos[1] >= 5)) {
      let shield = 0;
      for (let dc = -1; dc <= 1; dc++) {
        const sc = bkPos[1] + dc;
        if (sc < 0 || sc > 7) continue;
        const p1 = board[bkPos[0] + 1]?.[sc];
        const p2 = board[bkPos[0] + 2]?.[sc];
        if (p1?.type === 'p' && p1.color === 'b') shield += 12;
        else if (p2?.type === 'p' && p2.color === 'b') shield += 6;
      }
      score -= Math.round(shield * mgPhase);
    }
  }

  // Light tempo bonus for side to move
  score += game.turn() === 'w' ? 8 : -8;
  return score;
}

type TTFlag = 0 | 1 | 2; // 0 = EXACT, 1 = LOWER, 2 = UPPER
interface TTEntry {
  depth: number;
  score: number;
  flag: TTFlag;
  bestUci?: string;
}

const MAX_TT_SIZE = 24000;
const ttTable = new Map<string, TTEntry>();

function ttKey(fen: string): string {
  // Position + turn + castling + en-passant (ignore halfmove/fullmove clocks)
  return fen.split(' ').slice(0, 4).join(' ');
}

function storeTT(key: string, entry: TTEntry) {
  if (ttTable.size >= MAX_TT_SIZE) {
    ttTable.clear();
  }
  const existing = ttTable.get(key);
  if (!existing || entry.depth >= existing.depth) {
    ttTable.set(key, entry);
  }
}

const killerMoves: string[][] = Array.from({ length: 12 }, () => []);
const historyScores = new Map<string, number>();

function moveUci(m: Move): string {
  return `${m.from}${m.to}${m.promotion || ''}`;
}

function moveOrderScore(move: Move, ply: number, ttMove?: string): number {
  const uci = moveUci(move);
  if (ttMove && uci === ttMove) return 2_000_000;
  let score = 0;
  if (move.san.includes('#')) score += 1_500_000;
  if (move.captured) {
    score += 100_000 + 12 * PIECE_VALUES[move.captured] - PIECE_VALUES[move.piece];
  }
  if (move.promotion) score += 80_000 + PIECE_VALUES[move.promotion];
  if (move.san.includes('+')) score += 35_000;
  const killers = killerMoves[ply];
  if (killers) {
    if (killers[0] === uci) score += 28_000;
    else if (killers[1] === uci) score += 24_000;
  }
  if (move.san === 'O-O' || move.san === 'O-O-O') score += 600;
  score += Math.min(8000, historyScores.get(uci) || 0);
  // Subtle central move preference
  if (move.to === 'd4' || move.to === 'e4' || move.to === 'd5' || move.to === 'e5') {
    score += 120;
  }
  return score;
}

interface SearchCtx {
  nodes: number;
  maxNodes: number;
  deadline: number;
  aborted: boolean;
}

function quiescence(
  game: Chess,
  alpha: number,
  beta: number,
  maximizing: boolean,
  depthLeft: number,
  ctx: SearchCtx
): number {
  ctx.nodes++;
  if ((ctx.nodes & 127) === 0 && (ctx.nodes >= ctx.maxNodes || performance.now() >= ctx.deadline)) {
    ctx.aborted = true;
    return evaluateBoardStatic(game, true);
  }

  const standPat = evaluateBoardStatic(game, true);
  if (depthLeft <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;
  }

  const captures = game
    .moves({ verbose: true })
    .filter((m) => m.captured || m.promotion)
    .sort((a, b) => moveOrderScore(b, 10) - moveOrderScore(a, 10));

  if (!captures.length) return standPat;

  for (const move of captures) {
    // Delta pruning: skip hopeless captures far below alpha/beta
    if (!move.promotion && move.captured) {
      const gain = PIECE_VALUES[move.captured] + 220;
      if (maximizing && standPat + gain < alpha) continue;
      if (!maximizing && standPat - gain > beta) continue;
    }

    game.move(move);
    const val = quiescence(game, alpha, beta, !maximizing, depthLeft - 1, ctx);
    game.undo();
    if (ctx.aborted) return standPat;

    if (maximizing) {
      if (val >= beta) return beta;
      if (val > alpha) alpha = val;
    } else {
      if (val <= alpha) return alpha;
      if (val < beta) beta = val;
    }
  }
  return maximizing ? alpha : beta;
}

function alphaBeta(
  game: Chess,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  ctx: SearchCtx
): number {
  ctx.nodes++;
  if ((ctx.nodes & 127) === 0 && (ctx.nodes >= ctx.maxNodes || performance.now() >= ctx.deadline)) {
    ctx.aborted = true;
    return evaluateBoardStatic(game, true);
  }

  if (depth <= 0) {
    return quiescence(game, alpha, beta, maximizing, 1, ctx);
  }

  const key = ttKey(game.fen());
  const origAlpha = alpha;
  const origBeta = beta;
  const cached = ttTable.get(key);
  if (cached && cached.depth >= depth) {
    if (cached.flag === 0) return cached.score;
    if (cached.flag === 1 && cached.score > alpha) alpha = cached.score;
    else if (cached.flag === 2 && cached.score < beta) beta = cached.score;
    if (alpha >= beta) return cached.score;
  }

  const moves = game.moves({ verbose: true });
  if (!moves.length) {
    if (game.inCheck()) {
      return maximizing ? -95000 + ply * 120 : 95000 - ply * 120;
    }
    return 0;
  }

  moves.sort((a, b) => moveOrderScore(b, ply, cached?.bestUci) - moveOrderScore(a, ply, cached?.bestUci));

  // Beam cap deeper inner plies so chess.js never stalls on wide middlegame positions
  const limitCount = depth >= 2 ? Math.min(moves.length, 16) : moves.length;

  let bestScore = maximizing ? -Infinity : Infinity;
  let bestMoveUci = moveUci(moves[0]);

  for (let i = 0; i < limitCount; i++) {
    const m = moves[i];
    game.move(m);
    const val = alphaBeta(game, depth - 1, ply + 1, alpha, beta, !maximizing, ctx);
    game.undo();

    if (ctx.aborted) {
      return bestScore === Infinity || bestScore === -Infinity
        ? evaluateBoardStatic(game, true)
        : bestScore;
    }

    if (maximizing) {
      if (val > bestScore) {
        bestScore = val;
        bestMoveUci = moveUci(m);
      }
      if (val > alpha) alpha = val;
    } else {
      if (val < bestScore) {
        bestScore = val;
        bestMoveUci = moveUci(m);
      }
      if (val < beta) beta = val;
    }

    if (beta <= alpha) {
      if (!m.captured && !m.promotion && ply < killerMoves.length) {
        const uci = moveUci(m);
        const list = killerMoves[ply];
        if (list[0] !== uci) {
          list[1] = list[0];
          list[0] = uci;
        }
        historyScores.set(uci, Math.min(8000, (historyScores.get(uci) || 0) + depth * depth * 12));
      }
      break;
    }
  }

  const flag: TTFlag =
    bestScore <= origAlpha ? 2 : bestScore >= origBeta ? 1 : 0;
  storeTT(key, { depth, score: bestScore, flag, bestUci: bestMoveUci });
  return bestScore;
}

export function evaluatePositionFallback(
  fen: string,
  depth = 3,
  multiPv = 2,
  timeBudgetMs = 260
): EngineEvalResult {
  const game = new Chess(fen);
  if (game.isGameOver()) {
    let cp = 0;
    let mate: number | null = null;
    if (game.isCheckmate()) {
      mate = game.turn() === 'w' ? -1 : 1;
      cp = game.turn() === 'w' ? -9900 : 9900;
    }
    return {
      cp,
      mate,
      bestMoveUci: null,
      pv: [],
      depth: 0,
      source: 'minimax',
      lines: [],
    };
  }

  const maximizing = game.turn() === 'w';
  const rootMoves = game.moves({ verbose: true });
  const targetDepth = Math.max(1, Math.min(3, depth));
  const ctx: SearchCtx = {
    nodes: 0,
    maxNodes: targetDepth >= 3 ? 18000 : 9000,
    deadline: performance.now() + timeBudgetMs,
    aborted: false,
  };

  let scored: Array<{ move: Move; score: number; uci: string }> = rootMoves.map((m) => ({
    move: m,
    score: 0,
    uci: moveUci(m),
  }));
  let completedDepth = 0;

  // Iterative deepening: full capture-aware d=1 over all moves, then sharp beam search d=2..3
  for (let d = 1; d <= targetDepth; d++) {
    const iterScored: Array<{ move: Move; score: number; uci: string }> = [];
    const ordered =
      d === 1
        ? rootMoves.slice().sort((a, b) => moveOrderScore(b, 0) - moveOrderScore(a, 0))
        : scored.slice(0, d >= 3 ? 10 : scored.length).map((s) => s.move);

    for (const m of ordered) {
      game.move(m);
      // Use direct static+recapture evaluation on d=1, full alpha-beta+quiescence on d>=2
      const val =
        d === 1
          ? quiescence(game, -Infinity, Infinity, !maximizing, 1, ctx)
          : alphaBeta(game, d - 1, 1, -Infinity, Infinity, !maximizing, ctx);
      game.undo();
      if (ctx.aborted) break;
      iterScored.push({ move: m, score: val, uci: moveUci(m) });
    }

    if (iterScored.length === ordered.length) {
      iterScored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
      if (d >= 3 && ordered.length < scored.length) {
        const rest = scored.slice(ordered.length);
        scored = [...iterScored, ...rest];
      } else {
        scored = iterScored;
      }
      completedDepth = d;
    } else if (d === 1 && iterScored.length > 0) {
      iterScored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));
      scored = iterScored;
      completedDepth = 1;
      break;
    } else {
      break;
    }

    if (Math.abs(scored[0].score) > 85000) break; // Forced mate found!
    if (performance.now() >= ctx.deadline) break;
  }

  const top = scored[0];

  // Build up to 5-ply principal variation straight from the Transposition Table
  const pvGame = new Chess(fen);
  const pv: string[] = [];
  if (top) {
    pvGame.move(top.move);
    pv.push(top.uci);
    for (let i = 0; i < 4; i++) {
      if (pvGame.isGameOver()) break;
      const entry = ttTable.get(ttKey(pvGame.fen()));
      if (!entry?.bestUci) break;
      try {
        const nextM = pvGame.move({
          from: entry.bestUci.slice(0, 2),
          to: entry.bestUci.slice(2, 4),
          promotion: entry.bestUci.length > 4 ? entry.bestUci[4] : undefined,
        });
        if (!nextM) break;
        pv.push(entry.bestUci);
      } catch {
        break;
      }
    }
  }

  const mate =
    Math.abs(top.score) > 85000
      ? (top.score > 0 ? 1 : -1) * Math.max(1, Math.round((95000 - Math.abs(top.score)) / 120 / 2) + 1)
      : null;
  const clampedCp =
    mate !== null
      ? mate > 0
        ? 9900
        : -9900
      : Math.max(-1800, Math.min(1800, Math.round(top.score)));

  return {
    cp: clampedCp,
    mate,
    bestMoveUci: top.uci,
    pv,
    depth: Math.max(1, completedDepth),
    source: 'minimax',
    lines: scored.slice(0, multiPv).map((entry, idx) => ({
      multipv: idx + 1,
      cp: Math.max(-1800, Math.min(1800, Math.round(entry.score))),
      mate: Math.abs(entry.score) > 85000 ? (entry.score > 0 ? 1 : -1) : null,
      pv: [entry.uci],
    })),
  };
}

export function chooseBotMoveFallback(fen: string, elo: number, randomness: number): string | null {
  const depth = elo >= 2200 ? 4 : elo >= 1300 ? 3 : elo >= 700 ? 2 : 1;
  const budget = elo >= 2200 ? 240 : elo >= 1300 ? 150 : 90;
  const result = evaluatePositionFallback(fen, depth, 5, budget);
  const candidates = result.lines || [];
  if (!candidates.length) return result.bestMoveUci;

  // Low Elo players pick imperfect moves probabilistically
  if (randomness > 0 && Math.random() < randomness) {
    const poolSize =
      elo < 800
        ? Math.min(candidates.length, 5)
        : elo < 1400
        ? Math.min(candidates.length, 3)
        : Math.min(candidates.length, 2);
    const chosen = candidates[Math.floor(Math.random() * poolSize)];
    return chosen?.pv[0] || result.bestMoveUci;
  }
  return result.bestMoveUci;
}

export function getAttackedSquaresBy(game: Chess, color: 'w' | 'b'): Set<Square> {
  const attacked = new Set<Square>();
  const board = game.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== color) continue;
      const sq = `${'abcdefgh'[c]}${8 - r}` as Square;
      if (game.isAttacked(sq, color === 'w' ? 'b' : 'w')) {
        attacked.add(sq);
      }
    }
  }
  return attacked;
}
