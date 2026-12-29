import { Chess } from 'chess.js';
import { MoveClassification } from '../types/chess';

const SAC_VAL: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

const NAG_MAP: Record<string, MoveClassification> = {
  '$1': 'great',
  '$2': 'mistake',
  '$3': 'brilliant',
  '$4': 'blunder',
  '$6': 'inaccuracy',
};

/**
 * Extracts explicit PGN annotations (!!, !, ??, ?, ?!, $1..$6, or comment tags like {Brilliant} / {عبقرية})
 * indexed by 1-based ply number. Handles Chess.com, Lichess, and raw hand-annotated PGNs.
 */
export function parsePgnAnnotations(pgn: string): Record<number, MoveClassification> {
  const result: Record<number, MoveClassification> = {};
  if (!pgn || !pgn.trim()) return result;

  // Strip PGN header tags [...]
  const body = pgn.replace(/\[[^\]]*\]/g, ' ');

  // Tokenize preserving {comments}, (variations), NAGs ($N), move numbers, and SAN+glyph tokens
  const tokens: string[] = [];
  let i = 0;
  while (i < body.length) {
    const ch = body[i];
    if (ch === '{') {
      const end = body.indexOf('}', i + 1);
      if (end === -1) break;
      tokens.push(body.slice(i, end + 1));
      i = end + 1;
      continue;
    }
    if (ch === '(') {
      // Skip nested variations cleanly so main-line plies stay exact
      let depth = 1;
      i++;
      while (i < body.length && depth > 0) {
        if (body[i] === '(') depth++;
        else if (body[i] === ')') depth--;
        i++;
      }
      continue;
    }
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    let end = i;
    while (end < body.length && !/[\s{}()]/.test(body[end])) end++;
    tokens.push(body.slice(i, end));
    i = end;
  }

  let ply = 0;
  for (const tok of tokens) {
    // Result markers terminate
    if (tok === '1-0' || tok === '0-1' || tok === '1/2-1/2' || tok === '*') break;
    // Skip move numbers like "1.", "12...", "3."
    if (/^\d+\.+$/.test(tok)) continue;

    // PGN comment attached to the previous move
    if (tok.startsWith('{') && tok.endsWith('}')) {
      if (ply > 0 && !result[ply]) {
        const lower = tok.toLowerCase();
        if (lower.includes('brilliant') || lower.includes('عبقر') || lower.includes('برلينت') || lower.includes('!!')) {
          result[ply] = 'brilliant';
        } else if (lower.includes('great') || lower.includes('رائع')) {
          result[ply] = 'great';
        }
      }
      continue;
    }

    // Standard NAG ($3 = !!, $1 = !, etc.) attached to the previous move
    if (/^\$\d+$/.test(tok)) {
      if (ply > 0 && NAG_MAP[tok]) {
        result[ply] = NAG_MAP[tok];
      }
      continue;
    }

    // Strip trailing annotation symbols (!!, !?, ?!, ??, !, ?) from a SAN token
    const match = tok.match(/^([A-Za-z0-9=+#\-]+?)([!?]{1,2})?$/);
    if (!match) continue;
    const rawSan = match[1].replace(/^\d+\.+/, '');
    const glyph = match[2];
    if (!rawSan || rawSan === '.') continue;

    ply++;
    if (glyph === '!!') result[ply] = 'brilliant';
    else if (glyph === '!') result[ply] = 'great';
    else if (glyph === '??') result[ply] = 'blunder';
    else if (glyph === '?') result[ply] = 'mistake';
    else if (glyph === '?!') result[ply] = 'inaccuracy';
  }

  return result;
}

function isForcedMateInTwoFast(fenAfterMoverMove: string): boolean {
  try {
    const pos = new Chess(fenAfterMoverMove);
    if (pos.isCheckmate()) return false;
    const replies = pos.moves({ verbose: true });
    if (!replies.length || replies.length > 6) return false;
    for (const r of replies) {
      pos.move(r);
      const nextMoves = pos.moves({ verbose: true });
      let foundMate = false;
      for (const nm of nextMoves) {
        pos.move(nm);
        if (pos.isCheckmate()) {
          foundMate = true;
          pos.undo();
          break;
        }
        pos.undo();
      }
      pos.undo();
      if (!foundMate) return false;
    }
    return true;
  } catch {
    return false;
  }
}

function isSacrificeMove(
  replay: Chess,
  applied: { piece: string; to: string; color: 'w' | 'b'; captured?: string }
): boolean {
  if (!['q', 'r', 'b', 'n'].includes(applied.piece)) return false;
  const enemy = applied.color === 'w' ? 'b' : 'w';
  if (!replay.isAttacked(applied.to as never, enemy)) return false;
  if (!applied.captured) return true;
  return SAC_VAL[applied.piece] > SAC_VAL[applied.captured];
}

/**
 * Fast synchronous Brilliant (!!) detector for ANY raw PGN (runs in <10ms, zero engine wait).
 * Merges:
 * 1) Existing known classifications (e.g., from ReviewView Stockfish analysis)
 * 2) Explicit PGN annotations (!!, $3, {Brilliant}, etc.)
 * 3) Tactical sacrifice detection leading to forced mate-in-2 or checkmate within 4 plies
 */
export function resolvePgnClassifications(
  pgn: string,
  known?: Record<number, MoveClassification | undefined>
): Record<number, MoveClassification | undefined> {
  const merged: Record<number, MoveClassification | undefined> = { ...(known || {}) };
  if (!pgn || !pgn.trim()) return merged;

  // 1) Honor explicit PGN annotations (!! / $3 / {Brilliant} / etc.)
  const annotated = parsePgnAnnotations(pgn);
  for (const [k, v] of Object.entries(annotated)) {
    const ply = Number(k);
    if (v === 'brilliant' || !merged[ply]) {
      merged[ply] = v;
    }
  }

  // 2) Fast tactical sacrifice scan (finds hidden Brilliants even in unannotated PGNs!)
  try {
    const loader = new Chess();
    loader.loadPgn(pgn.trim());
    const history = loader.history({ verbose: true });
    const replay = new Chess();

    for (let i = 0; i < history.length; i++) {
      const ply = i + 1;
      const m = history[i];
      const applied = replay.move(m);
      if (!applied) break;

      if (merged[ply] === 'brilliant') continue;

      const isSac = isSacrificeMove(replay, applied);
      if (!isSac) continue;

      const fenAfter = replay.fen();
      let leadsToMate = isForcedMateInTwoFast(fenAfter);

      if (!leadsToMate && i + 1 < history.length) {
        const look = new Chess(fenAfter);
        try {
          for (let k = 1; k <= 4 && i + k < history.length; k++) {
            const nextMove = history[i + k];
            const res = look.move(nextMove);
            if (!res) break;
            if (look.isCheckmate() && res.color === applied.color) {
              leadsToMate = true;
              break;
            }
          }
        } catch {
          // ignore
        }
      }

      if (leadsToMate) {
        merged[ply] = 'brilliant';
      } else if (
        !merged[ply] &&
        applied.piece === 'q' &&
        (applied.san.includes('+') || replay.inCheck())
      ) {
        // Sound-looking Queen sacrifice with check
        merged[ply] = 'brilliant';
      }
    }
  } catch {
    // Keep whatever annotations were already parsed
  }

  return merged;
}

export interface PgnMetadata {
  white?: string;
  black?: string;
  whiteElo?: number;
  blackElo?: number;
  result?: 'win' | 'loss' | 'draw';
  resultRaw?: string;
  event?: string;
  opening?: string;
  eco?: string;
}

/**
 * Extracts standard PGN header metadata: White, Black, WhiteElo, BlackElo, Result, Event, Opening, ECO.
 * Ignores placeholder values like "?", "??", or empty strings.
 */
export function parsePgnMetadata(pgn: string): PgnMetadata {
  const meta: PgnMetadata = {};
  if (!pgn || !pgn.trim()) return meta;

  const tagRegex = /\[\s*([A-Za-z0-9_]+)\s+"([^"]*)"\s*\]/g;
  let match: RegExpExecArray | null;
  const cleanVal = (v: string) => {
    const t = v.trim();
    if (!t || t === '?' || t === '??' || t === '-') return undefined;
    return t;
  };

  while ((match = tagRegex.exec(pgn)) !== null) {
    const key = match[1].toLowerCase();
    const val = cleanVal(match[2]);
    if (!val) continue;

    if (key === 'white') meta.white = val;
    else if (key === 'black') meta.black = val;
    else if (key === 'whiteelo') {
      const n = parseInt(val, 10);
      if (Number.isFinite(n) && n >= 100) meta.whiteElo = n;
    } else if (key === 'blackelo') {
      const n = parseInt(val, 10);
      if (Number.isFinite(n) && n >= 100) meta.blackElo = n;
    } else if (key === 'result') {
      meta.resultRaw = val;
      if (val === '1-0') meta.result = 'win';
      else if (val === '0-1') meta.result = 'loss';
      else if (val === '1/2-1/2') meta.result = 'draw';
    } else if (key === 'event') {
      if (!/^live chess$/i.test(val) && !/^casual$/i.test(val)) meta.event = val;
    } else if (key === 'opening') {
      meta.opening = val;
    } else if (key === 'eco') {
      meta.eco = val;
    }
  }

  return meta;
}

/**
 * Automatically returns our built-in portrait if a PGN mentions Magnus Carlsen.
 */
export function getKnownAvatarForPlayerName(name?: string): string | undefined {
  if (!name) return undefined;
  const low = name.toLowerCase();
  if (low.includes('carlsen') || low.includes('magnus') || low.includes('ماغنوس') || low.includes('كارلسن')) {
    return '/src/assets/images/magnus_carlsen_portrait_1798106986981.jpg';
  }
  return undefined;
}

