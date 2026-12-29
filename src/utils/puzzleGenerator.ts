import { Chess, Square } from 'chess.js';
import { PUZZLES } from '../data/puzzlesAndLessons';
import { TacticalPuzzle } from '../types/chess';

export const TOTAL_PUZZLES = 1_000_000_000;

export type PuzzleThemeFilter =
  | 'all'
  | 'mate1'
  | 'mate2'
  | 'fork'
  | 'hanging'
  | 'promotion';

export const PUZZLE_THEMES: Array<{
  id: PuzzleThemeFilter;
  labelAr: string;
  labelEn: string;
  color: string;
}> = [
  { id: 'all', labelAr: 'الكل (مليار)', labelEn: 'All (1B)', color: '#e6912c' },
  { id: 'mate1', labelAr: 'كش مات في 1', labelEn: 'Mate in 1', color: '#ca3431' },
  { id: 'mate2', labelAr: 'كش مات في 2', labelEn: 'Mate in 2', color: '#d97706' },
  { id: 'fork', labelAr: 'شوكة تكتيكية', labelEn: 'Fork', color: '#81b64c' },
  { id: 'hanging', labelAr: 'قطعة معلقة', labelEn: 'Hanging Piece', color: '#5fa4c7' },
  { id: 'promotion', labelAr: 'ترقية بيدق', labelEn: 'Promotion', color: '#c084fc' },
];

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashSeed(id: number, salt: number): number {
  let h = (id * 2654435761) ^ (salt * 2246822519);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: () => number, arr: T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

function sq(fileIdx: number, rank: number): Square {
  return `${FILES[fileIdx]}${rank}` as Square;
}

function buildFen(
  pieces: Array<{ sq: Square; type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; color: 'w' | 'b' }>,
  turn: 'w' | 'b'
): string | null {
  const board: Array<Array<string>> = Array.from({ length: 8 }, () =>
    Array.from({ length: 8 }, () => '')
  );
  const used = new Set<string>();
  let wk = 0;
  let bk = 0;

  for (const p of pieces) {
    if (used.has(p.sq)) return null;
    used.add(p.sq);
    const f = FILES.indexOf(p.sq[0]);
    const r = Number(p.sq[1]) - 1;
    if (f < 0 || f > 7 || r < 0 || r > 7) return null;
    if (p.type === 'p' && (r === 0 || r === 7)) return null;
    if (p.type === 'k') {
      if (p.color === 'w') wk += 1;
      else bk += 1;
    }
    const ch = p.color === 'w' ? p.type.toUpperCase() : p.type;
    board[7 - r][f] = ch;
  }

  if (wk !== 1 || bk !== 1) return null;

  const rows: string[] = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let rowStr = '';
    for (let f = 0; f < 8; f++) {
      if (!board[r][f]) {
        empty += 1;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        rowStr += board[r][f];
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }
  return `${rows.join('/')} ${turn} - - 0 1`;
}

function isValidStartingFen(fen: string | null): Chess | null {
  if (!fen) return null;
  try {
    const c = new Chess(fen);
    if (c.isGameOver()) return null;
    // Ensure non-mover king is not already in check
    const oppTurn = c.turn() === 'w' ? 'b' : 'w';
    const pieces = c.board().flat();
    const oppKing = pieces.find((p) => p && p.type === 'k' && p.color === oppTurn);
    if (!oppKing) return null;
    if (c.isAttacked(oppKing.square, c.turn())) return null;
    return c;
  } catch {
    return null;
  }
}

const PIECE_VALUE: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

function squareDist(a: string, b: string): number {
  return Math.max(
    Math.abs(FILES.indexOf(a[0]) - FILES.indexOf(b[0])),
    Math.abs(Number(a[1]) - Number(b[1]))
  );
}

function generateMate1(rng: () => number, id: number): TacticalPuzzle | null {
  const turn: 'w' | 'b' = rng() < 0.7 ? 'w' : 'b';
  const opp: 'w' | 'b' = turn === 'w' ? 'b' : 'w';
  const backRank = turn === 'w' ? 8 : 1;
  const pawnRank = turn === 'w' ? 7 : 2;
  const myKingRank = turn === 'w' ? randInt(rng, 1, 2) : randInt(rng, 7, 8);
  const pattern = randInt(rng, 0, 2);

  const pieces: Array<{ sq: Square; type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; color: 'w' | 'b' }> = [];
  const kingFile = randInt(rng, 0, 7);

  if (pattern === 0) {
    // Classic Back-Rank Mate with Rook or Queen
    const enemyKingF = pick(rng, [1, 2, 5, 6]);
    pieces.push({ sq: sq(enemyKingF, backRank), type: 'k', color: opp });
    for (const df of [-1, 0, 1]) {
      const pf = enemyKingF + df;
      if (pf >= 0 && pf <= 7) {
        pieces.push({ sq: sq(pf, pawnRank), type: 'p', color: opp });
      }
    }
    const attackerType = rng() < 0.55 ? 'r' : 'q';
    let attackerF = randInt(rng, 0, 7);
    if (Math.abs(attackerF - enemyKingF) <= 1) attackerF = (enemyKingF + 4) % 8;
    const attackerRank = turn === 'w' ? randInt(rng, 1, 5) : randInt(rng, 4, 8);
    pieces.push({ sq: sq(attackerF, attackerRank), type: attackerType, color: turn });
    // Optional safe pawn(s) for variety
    if (rng() < 0.85) {
      const mf = randInt(rng, 0, 6);
      pieces.push({ sq: sq(mf, turn === 'w' ? 2 : 7), type: 'p', color: turn });
      if (mf + 1 <= 7) pieces.push({ sq: sq(mf + 1, turn === 'w' ? 2 : 7), type: 'p', color: turn });
    }
    // Own king out of the way
    const mkf = Math.abs(kingFile - enemyKingF) > 1 ? kingFile : (enemyKingF + 3) % 8;
    pieces.push({ sq: sq(mkf, myKingRank), type: 'k', color: turn });
    // Extra decoy enemy piece far from back rank to create massive uniqueness
    if (rng() < 0.7) {
      const decoyF = (enemyKingF + randInt(rng, 2, 5)) % 8;
      const decoyRank = turn === 'w' ? randInt(rng, 4, 6) : randInt(rng, 3, 5);
      pieces.push({ sq: sq(decoyF, decoyRank), type: pick(rng, ['n', 'b', 'p']), color: opp });
    }
  } else if (pattern === 1) {
    // Queen + Support King/Rook box mate on the edge
    const side = rng() < 0.5 ? 0 : 7;
    const qSide = side === 0 ? 1 : 6;
    const oppRank = randInt(rng, 2, 7);
    pieces.push({ sq: sq(side, oppRank), type: 'k', color: opp });
    pieces.push({
      sq: sq(side === 0 ? 2 : 5, oppRank),
      type: 'k',
      color: turn,
    });
    const qStartF = pick(rng, [2, 3, 4, 5].filter((f) => f !== (side === 0 ? 2 : 5)));
    const qStartR = randInt(rng, 1, 8);
    pieces.push({ sq: sq(qStartF, qStartR), type: 'q', color: turn });
    // Add one subtle decoy pawn
    if (rng() < 0.75) {
      pieces.push({
        sq: sq(side === 0 ? 5 : 2, turn === 'w' ? 3 : 6),
        type: 'p',
        color: opp,
      });
    }
    void qSide;
  } else {
    // Queen + Rook / Two Rooks ladder mate
    const oppRank = backRank;
    const enemyKingF = randInt(rng, 1, 6);
    const guardRank = turn === 'w' ? 7 : 2;
    pieces.push({ sq: sq(enemyKingF, oppRank), type: 'k', color: opp });
    let r1F = randInt(rng, 0, 7);
    let r2F = randInt(rng, 0, 7);
    if (Math.abs(r1F - enemyKingF) <= 1) r1F = (enemyKingF + 3) % 8;
    if (Math.abs(r2F - enemyKingF) <= 1 || r2F === r1F) r2F = (enemyKingF + 5) % 8;
    pieces.push({ sq: sq(r1F, guardRank), type: 'r', color: turn });
    pieces.push({
      sq: sq(r2F, turn === 'w' ? randInt(rng, 2, 6) : randInt(rng, 3, 7)),
      type: rng() < 0.5 ? 'r' : 'q',
      color: turn,
    });
    pieces.push({ sq: sq(randInt(rng, 0, 7), turn === 'w' ? 1 : 8), type: 'k', color: turn });
  }

  const fen = buildFen(pieces, turn);
  const chess = isValidStartingFen(fen);
  if (!chess) return null;

  const legal = chess.moves({ verbose: true });
  const mates = legal.filter((m) => m.san.includes('#'));
  if (mates.length !== 1) return null;

  const move = mates[0];
  const uci = `${move.from}${move.to}${move.promotion || ''}`;
  const isWhite = turn === 'w';

  return {
    id: `g-${id}`,
    titleAr: `كش مات حاسم #${formatPuzzleNumber(id)}`,
    titleEn: `Forced Mate #${formatPuzzleNumber(id)}`,
    themeAr: 'كش مات في 1',
    themeEn: 'Mate in 1',
    rating: randInt(rng, 700, 1250),
    fen: fen!,
    moves: [uci],
    hintAr: isWhite
      ? 'ابحث عن نقلة بيضاء توجه كش مات فوري للملك الأسود.'
      : 'ابحث عن نقلة سوداء توجه كش مات فوري للملك الأبيض.',
    hintEn: isWhite
      ? 'Find the White move that delivers an immediate checkmate.'
      : 'Find the Black move that delivers an immediate checkmate.',
    explanationAr: `النقلة ${move.san} تنهي المباراة فوراً بكش مات لا مفر منه!`,
    explanationEn: `${move.san} ends the game immediately with an unstoppable checkmate!`,
  };
}

function generateFork(rng: () => number, id: number): TacticalPuzzle | null {
  const turn: 'w' | 'b' = rng() < 0.65 ? 'w' : 'b';
  const opp: 'w' | 'b' = turn === 'w' ? 'b' : 'w';

  // Pick a target fork landing square for the knight (central/advanced)
  const fx = randInt(rng, 2, 5);
  const fy = randInt(rng, 2, 6);
  const forkSq = sq(fx, fy);

  const offsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  const targets = offsets
    .map(([dx, dy]) => [fx + dx, fy + dy])
    .filter(([x, y]) => x >= 0 && x <= 7 && y >= 0 && y <= 7)
    .map(([x, y]) => sq(x, y));

  if (targets.length < 3) return null;

  // Pick king target, high-value target (Q or R), and knight starting square
  const shuffled = [...targets].sort(() => rng() - 0.5);
  const oppKingSq = shuffled[0];
  const highTargetSq = shuffled[1];
  const knightStartSq = shuffled[2];

  if (squareDist(oppKingSq, forkSq) < 1 || squareDist(oppKingSq, highTargetSq) <= 1) return null;

  // Put our king safely away from enemy king and target
  let myKingSq: Square | null = null;
  for (let tries = 0; tries < 20; tries++) {
    const cand = sq(randInt(rng, 0, 7), turn === 'w' ? randInt(rng, 1, 2) : randInt(rng, 7, 8));
    if (
      cand !== oppKingSq &&
      cand !== highTargetSq &&
      cand !== knightStartSq &&
      cand !== forkSq &&
      squareDist(cand, oppKingSq) >= 3 &&
      squareDist(cand, highTargetSq) >= 2
    ) {
      myKingSq = cand;
      break;
    }
  }
  if (!myKingSq) return null;

  const targetType: 'q' | 'r' = rng() < 0.45 ? 'q' : 'r';
  const pieces: Array<{ sq: Square; type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; color: 'w' | 'b' }> = [
    { sq: myKingSq, type: 'k', color: turn },
    { sq: oppKingSq, type: 'k', color: opp },
    { sq: highTargetSq, type: targetType, color: opp },
    { sq: knightStartSq, type: 'n', color: turn },
  ];

  // Add 1-2 decoy pawns away from the fork square for realism & billions of permutations
  const decoyCount = randInt(rng, 1, 3);
  for (let i = 0; i < decoyCount; i++) {
    const dp = sq(randInt(rng, 0, 7), randInt(rng, 2, 7));
    if (
      dp !== forkSq &&
      dp !== knightStartSq &&
      dp !== oppKingSq &&
      dp !== highTargetSq &&
      dp !== myKingSq &&
      squareDist(dp, forkSq) >= 2
    ) {
      pieces.push({ sq: dp, type: 'p', color: i % 2 === 0 ? opp : turn });
    }
  }

  const fen = buildFen(pieces, turn);
  const chess = isValidStartingFen(fen);
  if (!chess) return null;

  // Verify the knight fork move is legal and safe (not attacked by any enemy piece except king if defended — here simply unattacked!)
  const legal = chess.moves({ verbose: true });
  const forkMove = legal.find((m) => m.from === knightStartSq && m.to === forkSq);
  if (!forkMove) return null;

  chess.move(forkMove);
  // Fork square must NOT be attacked by opponent
  if (chess.isAttacked(forkSq, opp)) return null;
  if (!chess.inCheck()) return null;

  // Pick a legal king reply that does NOT protect or save the target piece
  const replies = chess.moves({ verbose: true });
  if (replies.length === 0) return null;
  const bestReply = replies.find((r) => {
    const tmp = new Chess(chess.fen());
    tmp.move(r);
    const canTake = tmp.moves({ verbose: true }).some((m) => m.from === forkSq && m.to === highTargetSq);
    return canTake;
  });
  if (!bestReply) return null;

  // Ensure the knight can actually capture the target piece cleanly next move
  const afterReply = new Chess(chess.fen());
  afterReply.move(bestReply);
  const captureMove = afterReply
    .moves({ verbose: true })
    .find((m) => m.from === forkSq && m.to === highTargetSq);
  if (!captureMove) return null;

  const isWhite = turn === 'w';
  return {
    id: `g-${id}`,
    titleAr: `شوكة ملكية #${formatPuzzleNumber(id)}`,
    titleEn: `Royal Fork #${formatPuzzleNumber(id)}`,
    themeAr: 'شوكة تكتيكية',
    themeEn: 'Fork',
    rating: randInt(rng, 900, 1550),
    fen: fen!,
    moves: [
      `${forkMove.from}${forkMove.to}`,
      `${bestReply.from}${bestReply.to}`,
      `${captureMove.from}${captureMove.to}`,
    ],
    hintAr: isWhite
      ? 'ابحث عن قفزة حصان تهاجم الملك وقطعة كبيرة في الوقت نفسه.'
      : 'ابحث عن قفزة حصان سوداء تهاجم الملك وقطعة كبيرة في آنٍ واحد.',
    hintEn: isWhite
      ? 'Find a knight jump attacking the enemy king and a major piece together.'
      : 'Find a Black knight fork attacking both king and major piece.',
    explanationAr: `النقلة ${forkMove.san} تصنع شوكة ملكية قاتلة وتفوز بـ${targetType === 'q' ? 'الوزير' : 'القلعة'} بلا مقابل!`,
    explanationEn: `${forkMove.san} forks the king and the ${targetType === 'q' ? 'queen' : 'rook'}, winning decisive material!`,
  };
}

function generateHanging(rng: () => number, id: number): TacticalPuzzle | null {
  const turn: 'w' | 'b' = rng() < 0.65 ? 'w' : 'b';
  const opp: 'w' | 'b' = turn === 'w' ? 'b' : 'w';

  const targetType: 'q' | 'r' | 'b' | 'n' = pick(rng, ['q', 'r', 'r', 'b', 'n']);
  const capturerType: 'q' | 'r' | 'b' | 'n' =
    targetType === 'q' ? pick(rng, ['r', 'b', 'n', 'q']) : pick(rng, ['b', 'n', 'r', 'q']);

  const tx = randInt(rng, 1, 6);
  const ty = randInt(rng, 2, 6);
  const targetSq = sq(tx, ty);

  // Pick a capturer start square matching capturer piece geometry
  let startSq: Square | null = null;
  if (capturerType === 'r' || capturerType === 'q') {
    const horizontal = rng() < 0.5;
    const dist = randInt(rng, 2, 4);
    const sx = horizontal ? (tx + dist <= 7 ? tx + dist : tx - dist) : tx;
    const sy = horizontal ? ty : ty + dist <= 7 ? ty + dist : ty - dist;
    if (sx >= 0 && sx <= 7 && sy >= 0 && sy <= 7) startSq = sq(sx, sy);
  } else if (capturerType === 'b') {
    const dx = rng() < 0.5 ? 2 : -2;
    const dy = rng() < 0.5 ? 2 : -2;
    if (tx + dx >= 0 && tx + dx <= 7 && ty + dy >= 0 && ty + dy <= 7) {
      startSq = sq(tx + dx, ty + dy);
    }
  } else {
    const opts = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
      .map(([dx, dy]) => [tx + dx, ty + dy])
      .filter(([x, y]) => x >= 0 && x <= 7 && y >= 0 && y <= 7);
    if (opts.length) {
      const [sx, sy] = pick(rng, opts);
      startSq = sq(sx, sy);
    }
  }
  if (!startSq || startSq === targetSq) return null;

  const oppKingSq = sq((tx + 3) % 8, turn === 'w' ? 8 : 1);
  const myKingSq = sq((tx + 4) % 8, turn === 'w' ? 1 : 8);

  const pieces: Array<{ sq: Square; type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; color: 'w' | 'b' }> = [
    { sq: myKingSq, type: 'k', color: turn },
    { sq: oppKingSq, type: 'k', color: opp },
    { sq: targetSq, type: targetType, color: opp },
    { sq: startSq, type: capturerType, color: turn },
  ];

  // Add decoy pawns
  for (let i = 0; i < 3; i++) {
    const dp = sq(randInt(rng, 0, 7), randInt(rng, 2, 7));
    if (
      dp !== targetSq &&
      dp !== startSq &&
      dp !== oppKingSq &&
      dp !== myKingSq &&
      squareDist(dp, targetSq) >= 2
    ) {
      pieces.push({ sq: dp, type: 'p', color: i === 0 ? opp : turn });
    }
  }

  const fen = buildFen(pieces, turn);
  const chess = isValidStartingFen(fen);
  if (!chess) return null;

  // Verify capturing target is strictly legal and target is UNDEFENDED
  if (chess.isAttacked(targetSq, opp)) return null;
  const legal = chess.moves({ verbose: true });
  const capMove = legal.find((m) => m.from === startSq && m.to === targetSq && m.captured === targetType);
  if (!capMove) return null;

  // Ensure no higher-value capture exists
  const bestCapture = legal.reduce(
    (best, m) => Math.max(best, m.captured ? PIECE_VALUE[m.captured] : 0),
    0
  );
  if (bestCapture > PIECE_VALUE[targetType]) return null;

  return {
    id: `g-${id}`,
    titleAr: `اقتناص قطعة معلّقة #${formatPuzzleNumber(id)}`,
    titleEn: `Hanging Piece #${formatPuzzleNumber(id)}`,
    themeAr: 'قطعة معلقة',
    themeEn: 'Hanging Piece',
    rating: randInt(rng, 650, 1150),
    fen: fen!,
    moves: [`${capMove.from}${capMove.to}`],
    hintAr: 'راقب قطع الخصم جيداً: هناك قطعة غير محمية تنتظر من يلتقطها!',
    hintEn: 'Spot the undefended enemy piece ready to be captured cleanly.',
    explanationAr: `النقلة ${capMove.san} تلتقط قطعة معلّقة مجاناً وتمنحك تفوقاً مادياً حاسماً!`,
    explanationEn: `${capMove.san} captures an undefended piece for free, securing a decisive advantage!`,
  };
}

function generatePromotion(rng: () => number, id: number): TacticalPuzzle | null {
  const turn: 'w' | 'b' = rng() < 0.7 ? 'w' : 'b';
  const opp: 'w' | 'b' = turn === 'w' ? 'b' : 'w';
  const pf = randInt(rng, 0, 7);
  const pr = turn === 'w' ? 7 : 2;
  const promoRank = turn === 'w' ? 8 : 1;
  const myKingF = pf <= 5 ? pf + 1 : pf - 1;
  const oppKingF = pf <= 3 ? randInt(rng, 5, 7) : randInt(rng, 0, 2);

  const pieces: Array<{ sq: Square; type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; color: 'w' | 'b' }> = [
    { sq: sq(pf, pr), type: 'p', color: turn },
    { sq: sq(myKingF, turn === 'w' ? 6 : 3), type: 'k', color: turn },
    { sq: sq(oppKingF, turn === 'w' ? 6 : 3), type: 'k', color: opp },
  ];

  // Add an enemy pawn on the opposite wing to create authentic endgame tension
  const epf = oppKingF;
  const epr = turn === 'w' ? randInt(rng, 3, 5) : randInt(rng, 4, 6);
  pieces.push({ sq: sq(epf, epr), type: 'p', color: opp });
  if (rng() < 0.65 && epf !== myKingF) {
    pieces.push({ sq: sq(pf === 0 ? 1 : pf - 1, turn === 'w' ? 3 : 6), type: 'p', color: turn });
  }

  const fen = buildFen(pieces, turn);
  const chess = isValidStartingFen(fen);
  if (!chess) return null;

  const promoMove = chess
    .moves({ verbose: true })
    .find((m) => m.from === sq(pf, pr) && m.to === sq(pf, promoRank) && m.promotion === 'q');
  if (!promoMove) return null;

  // Verify enemy king cannot immediately capture the newly promoted queen
  chess.move(promoMove);
  if (chess.isAttacked(sq(pf, promoRank), opp)) return null;

  return {
    id: `g-${id}`,
    titleAr: `ترقية بيدق حاسمة #${formatPuzzleNumber(id)}`,
    titleEn: `Winning Promotion #${formatPuzzleNumber(id)}`,
    themeAr: 'ترقية بيدق',
    themeEn: 'Promotion',
    rating: randInt(rng, 700, 1180),
    fen: fen!,
    moves: [`${promoMove.from}${promoMove.to}q`],
    hintAr: 'ادفع البيدق السالك إلى الصف الأخير لترقيته إلى وزير!',
    hintEn: 'Push the passed pawn to the final rank to promote safely to a queen.',
    explanationAr: `النقلة ${promoMove.san} تمنحك وزيراً جديداً وتحسم النهاية فوراً!`,
    explanationEn: `${promoMove.san} promotes safely to a queen and wins the endgame on the spot!`,
  };
}

function generateMate2(rng: () => number, id: number): TacticalPuzzle | null {
  const turn: 'w' | 'b' = rng() < 0.7 ? 'w' : 'b';
  const opp: 'w' | 'b' = turn === 'w' ? 'b' : 'w';
  const backRank = turn === 'w' ? 8 : 1;
  const secondRank = turn === 'w' ? 7 : 2;
  const thirdRank = turn === 'w' ? 6 : 3;

  // Classic Corridor/Back-Rank Mate-in-2 with Rook sacrifice or double check deflection
  const oppKF = pick(rng, [1, 2, 5, 6]);
  const defenderF = oppKF <= 3 ? 0 : 7;
  const attackerF1 = (oppKF + 2) % 8;
  const attackerF2 = (oppKF + 3) % 8;

  const pieces: Array<{ sq: Square; type: 'k' | 'q' | 'r' | 'b' | 'n' | 'p'; color: 'w' | 'b' }> = [
    { sq: sq(oppKF, backRank), type: 'k', color: opp },
    { sq: sq(defenderF, backRank), type: 'r', color: opp },
    { sq: sq(attackerF1, turn === 'w' ? 2 : 7), type: 'r', color: turn },
    { sq: sq(attackerF2, turn === 'w' ? 1 : 8), type: 'r', color: turn },
    { sq: sq(oppKF, thirdRank), type: 'p', color: turn },
    { sq: sq((oppKF + 4) % 8, turn === 'w' ? 1 : 8), type: 'k', color: turn },
  ];

  // Add trapped pawns in front of enemy king
  for (const df of [-1, 0, 1]) {
    const pf = oppKF + df;
    if (pf >= 0 && pf <= 7) {
      pieces.push({ sq: sq(pf, secondRank), type: 'p', color: opp });
    }
  }

  const fen = buildFen(pieces, turn);
  const chess = isValidStartingFen(fen);
  if (!chess) return null;

  // Verify forced mate in 2 (single reply to first check -> mate on move 2)
  const legal1 = chess.moves({ verbose: true });
  for (const m1 of legal1) {
    if (!m1.san.includes('+') || m1.san.includes('#')) continue;
    const c1 = new Chess(chess.fen());
    c1.move(m1);
    const replies = c1.moves({ verbose: true });
    if (replies.length === 1) {
      const r1 = replies[0];
      const c2 = new Chess(c1.fen());
      c2.move(r1);
      const mates2 = c2.moves({ verbose: true }).filter((m2) => m2.san.includes('#'));
      if (mates2.length >= 1) {
        const m2 = mates2[0];
        return {
          id: `g-${id}`,
          titleAr: `كش مات في نقلتين #${formatPuzzleNumber(id)}`,
          titleEn: `Mate in 2 #${formatPuzzleNumber(id)}`,
          themeAr: 'كش مات في 2',
          themeEn: 'Mate in 2',
          rating: randInt(rng, 1150, 1780),
          fen: fen!,
          moves: [
            `${m1.from}${m1.to}${m1.promotion || ''}`,
            `${r1.from}${r1.to}${r1.promotion || ''}`,
            `${m2.from}${m2.to}${m2.promotion || ''}`,
          ],
          hintAr: 'ضحِّ بقلعة لكسر الحارس الأخير في الصف الخلفي ثم وجّه الضربة القاضية!',
          hintEn: 'Sacrifice to deflect the back-rank defender, then deliver checkmate on the second move!',
          explanationAr: `تسلسل عبقري: ${m1.san} ثم رد إجباري ${r1.san} وينتهي بـ ${m2.san}!`,
          explanationEn: `Forcing sequence: ${m1.san}, forced reply ${r1.san}, finishing with ${m2.san}!`,
        };
      }
    }
  }

  return null;
}

export function formatPuzzleNumber(id: number): string {
  return Math.max(1, Math.min(TOTAL_PUZZLES, Math.floor(id))).toLocaleString('en-US');
}

export function getDailyPuzzleId(): number {
  const now = new Date();
  const key = now.getUTCFullYear() * 10000 + (now.getUTCMonth() + 1) * 100 + now.getUTCDate();
  return (hashSeed(key, 777) % TOTAL_PUZZLES) + 1;
}

export function getRandomPuzzleId(themeFilter: PuzzleThemeFilter = 'all'): number {
  const base = Math.floor(Math.random() * TOTAL_PUZZLES) + 1;
  void themeFilter;
  return base;
}

function resolveTheme(id: number, filter: PuzzleThemeFilter): Exclude<PuzzleThemeFilter, 'all'> {
  if (filter !== 'all') return filter;
  const pickIdx = hashSeed(id, 91) % 10;
  if (pickIdx <= 2) return 'mate1';
  if (pickIdx <= 4) return 'fork';
  if (pickIdx <= 6) return 'hanging';
  if (pickIdx <= 8) return 'promotion';
  return 'mate2';
}

/**
 * Generates or retrieves a 100% legal, chess.js-verified tactical puzzle
 * across 1,000,000,000 deterministic puzzle IDs (#1 to #1,000,000,000).
 */
export function getPuzzleById(
  rawId: number,
  themeFilter: PuzzleThemeFilter = 'all'
): TacticalPuzzle {
  const id = Math.max(1, Math.min(TOTAL_PUZZLES, Math.floor(rawId || 1)));

  // Use curated classics for IDs #1..PUZZLES.length when no specific filter is active
  if (themeFilter === 'all' && id <= PUZZLES.length) {
    return PUZZLES[id - 1];
  }

  const theme = resolveTheme(id, themeFilter);
  const generators: Record<Exclude<PuzzleThemeFilter, 'all'>, (rng: () => number, pid: number) => TacticalPuzzle | null> = {
    mate1: generateMate1,
    mate2: generateMate2,
    fork: generateFork,
    hanging: generateHanging,
    promotion: generatePromotion,
  };

  for (let attempt = 0; attempt < 28; attempt++) {
    const rng = mulberry32(hashSeed(id, attempt * 37 + 13));
    const result = generators[theme](rng, id);
    if (result) return result;
  }

  // Secondary theme retry so every single ID always yields a verified legal puzzle
  for (let attempt = 0; attempt < 16; attempt++) {
    const rng = mulberry32(hashSeed(id, attempt * 71 + 997));
    const result = generateMate1(rng, id) || generateHanging(rng, id) || generatePromotion(rng, id);
    if (result) return result;
  }

  // Absolute fallback to curated classic (guaranteed legal)
  return PUZZLES[(id - 1) % PUZZLES.length];
}
