import { Chess, Square } from 'chess.js';
import { BoardTheme, Language, MoveClassification } from '../types/chess';
import {
  getTransientPulse,
  PhonkTrackData,
  sampleEnvelope,
} from './phonkAudio';
import {
  getKnownAvatarForPlayerName,
  parsePgnMetadata,
  resolvePgnClassifications,
} from './pgnAnnotations';

export type VideoStylePreset = 'editorial' | 'green' | 'wood' | 'slate' | 'vice' | 'marble' | 'emerald';

export interface HighlightGameInput {
  pgn: string;
  playerName: string;
  playerElo: number;
  opponentName: string;
  opponentElo: number;
  opponentAvatarUrl?: string;
  result: 'win' | 'loss' | 'draw';
  reasonLabel: string;
  ratingChange?: number;
  openingLabel?: string;
  boardTheme?: BoardTheme;
  videoStyle?: VideoStylePreset;
  customHeadline?: string;
  flipped?: boolean;
  lang: Language;
  /** Optional known classifications indexed by 1-based ply from ReviewView or PlayView */
  classificationsByPly?: Record<number, MoveClassification | undefined>;
}

interface TactArrow {
  from: string;
  to: string;
  isKnight: boolean;
  color: string;
}

interface ParsedStep {
  ply: number;
  san: string;
  from: string;
  to: string;
  piece: string;
  color: 'w' | 'b';
  fenBefore: string;
  fenAfter: string;
  captured?: string;
  promotion?: string;
  classification?: MoveClassification;
  isCheck: boolean;
  isMate: boolean;
  checkedKingSq: string | null;
  attackArrows: TactArrow[];
}

interface VideoPalette {
  light: string;
  dark: string;
  bgTop: string;
  bgBottom: string;
  vignetteEdge: string;
  accent: string;
  pieceWhiteFill: string;
  pieceWhiteStroke: string;
  pieceBlackFill: string;
  pieceBlackStroke: string;
}

const VIDEO_PALETTES: Record<VideoStylePreset, VideoPalette> = {
  editorial: {
    light: '#f1f1f5',
    dark: '#7c7887',
    bgTop: '#242228',
    bgBottom: '#100f13',
    vignetteEdge: 'rgba(12, 10, 16, 0.86)',
    accent: '#23e5d7',
    pieceWhiteFill: '#f7f7fa',
    pieceWhiteStroke: '#222026',
    pieceBlackFill: '#3b3742',
    pieceBlackStroke: '#141218',
  },
  green: {
    light: '#eeeed2',
    dark: '#769656',
    bgTop: '#1c2419',
    bgBottom: '#0b0f0a',
    vignetteEdge: 'rgba(8, 12, 8, 0.85)',
    accent: '#81b64c',
    pieceWhiteFill: '#f9f8f2',
    pieceWhiteStroke: '#22241f',
    pieceBlackFill: '#2f2d2a',
    pieceBlackStroke: '#11100f',
  },
  wood: {
    light: '#f0d9b5',
    dark: '#b58863',
    bgTop: '#261d16',
    bgBottom: '#100c09',
    vignetteEdge: 'rgba(14, 10, 7, 0.86)',
    accent: '#f7c045',
    pieceWhiteFill: '#fbf5e9',
    pieceWhiteStroke: '#2a1f16',
    pieceBlackFill: '#35261c',
    pieceBlackStroke: '#140e0a',
  },
  slate: {
    light: '#e4e8ee',
    dark: '#5d738d',
    bgTop: '#18212b',
    bgBottom: '#0a0e14',
    vignetteEdge: 'rgba(8, 11, 18, 0.86)',
    accent: '#4fa3f7',
    pieceWhiteFill: '#f6f8fb',
    pieceWhiteStroke: '#1c2530',
    pieceBlackFill: '#293545',
    pieceBlackStroke: '#0d131a',
  },
  vice: {
    light: '#f6e7f4',
    dark: '#6c467e',
    bgTop: '#2a1633',
    bgBottom: '#0f0815',
    vignetteEdge: 'rgba(14, 7, 22, 0.88)',
    accent: '#ff4d84',
    pieceWhiteFill: '#fff5fb',
    pieceWhiteStroke: '#2b1336',
    pieceBlackFill: '#2c1d3d',
    pieceBlackStroke: '#100817',
  },
  marble: {
    light: '#f2f1ed',
    dark: '#5e6368',
    bgTop: '#202224',
    bgBottom: '#0d0e10',
    vignetteEdge: 'rgba(10, 11, 13, 0.86)',
    accent: '#e2e5e8',
    pieceWhiteFill: '#faf9f5',
    pieceWhiteStroke: '#232629',
    pieceBlackFill: '#303438',
    pieceBlackStroke: '#111214',
  },
  emerald: {
    light: '#e5f2ea',
    dark: '#2d7a5f',
    bgTop: '#122921',
    bgBottom: '#07120e',
    vignetteEdge: 'rgba(6, 16, 12, 0.86)',
    accent: '#34d399',
    pieceWhiteFill: '#f5fcf8',
    pieceWhiteStroke: '#133328',
    pieceBlackFill: '#1d4034',
    pieceBlackStroke: '#081812',
  },
};

const PIECE_VALUES: Record<string, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 100,
};

const PIECE_SVG_PATHS: Record<string, string[]> = {
  p: [
    'M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z',
  ],
  r: [
    'M9 39h27v-3H9v3zM12.5 32l1.5-2.5h17l1.5 2.5h-20zM12 36v-4h21v4H12z',
    'M14 29.5v-13h17v13H14z',
    'M14 16.5L11 14h23l-3 2.5H14zM11 14V9h4v2h5V9h5v2h5V9h4v5H11z',
  ],
  n: [
    'M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21',
    'M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3',
  ],
  b: [
    'M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.35.49-2.32.47-3-.5 1.35-1.94 3-2 3-2z',
    'M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z',
    'M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z',
  ],
  q: [
    'M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z',
    'M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z',
  ],
  k: [
    'M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5',
    'M12.5 37c5.5 3.5 14.5 3.5 20 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-2.5-7.5-12-10.5-16-4-3 6 6 10.5 6 10.5v7z',
  ],
};

const pathCache = new Map<string, Path2D[]>();
function getPiecePaths(type: string): Path2D[] {
  const cached = pathCache.get(type);
  if (cached) return cached;
  const built = (PIECE_SVG_PATHS[type] || []).map((d) => new Path2D(d));
  pathCache.set(type, built);
  return built;
}

const SWITCH_COLORS = ['#23e5d7', '#ff3b7f', '#f7c045', '#4fa3f7', '#7ad12d'];

function easeOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 3);
}

function easeOutExpo(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
}

function easeInOutCubic(x: number): number {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function countBeforeSorted(arr: number[], t: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (arr[mid] <= t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function squareToXY(sq: string, bx: number, by: number, sqSize: number, flipped: boolean) {
  const file = sq.charCodeAt(0) - 97;
  const rank = parseInt(sq[1], 10) - 1;
  const col = flipped ? 7 - file : file;
  const row = flipped ? rank : 7 - rank;
  return { x: bx + col * sqSize, y: by + row * sqSize };
}

function findKingSquare(chess: Chess, color: 'w' | 'b'): string | null {
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.type === 'k' && p.color === color) {
        return `${String.fromCharCode(97 + c)}${8 - r}`;
      }
    }
  }
  return null;
}

/**
 * Pre-render all 12 chess piece sprites once with crisp outlines & baked soft shadow.
 * Eliminates expensive per-frame SVG Path2D fills & CPU shadowBlur stalls!
 */
function buildPieceSpriteCache(
  palette: VideoPalette,
  spriteSize = 112
): Record<string, HTMLCanvasElement> {
  const cache: Record<string, HTMLCanvasElement> = {};
  const colors: Array<'w' | 'b'> = ['w', 'b'];
  const types = ['p', 'n', 'b', 'r', 'q', 'k'];

  for (const color of colors) {
    const isWhite = color === 'w';
    for (const type of types) {
      const c = document.createElement('canvas');
      c.width = spriteSize;
      c.height = spriteSize;
      const ctx = c.getContext('2d');
      if (!ctx) continue;

      const scale = (spriteSize / 45) * 0.9;
      ctx.translate(spriteSize / 2, spriteSize / 2);
      ctx.scale(scale, scale);
      ctx.translate(-22.5, -22.5);

      ctx.fillStyle = isWhite ? palette.pieceWhiteFill : palette.pieceBlackFill;
      ctx.strokeStyle = isWhite ? palette.pieceWhiteStroke : palette.pieceBlackStroke;
      ctx.lineWidth = isWhite ? 2.15 : 1.95;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.shadowColor = isWhite ? 'rgba(0,0,0,0.4)' : 'rgba(0,0,0,0.48)';
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 2.5;

      const paths = getPiecePaths(type);
      for (const p of paths) {
        ctx.fill(p);
        ctx.stroke(p);
      }

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      if (type === 'k') {
        ctx.beginPath();
        ctx.moveTo(22.5, 11.6);
        ctx.lineTo(22.5, 5.8);
        ctx.moveTo(19.6, 8.2);
        ctx.lineTo(25.4, 8.2);
        ctx.strokeStyle = isWhite ? palette.pieceWhiteStroke : '#d9d5e2';
        ctx.lineWidth = 2.4;
        ctx.stroke();
      } else if (type === 'q') {
        const tips = [
          [6, 12],
          [14, 9],
          [22.5, 8],
          [31, 9],
          [39, 12],
        ];
        for (const [tx, ty] of tips) {
          ctx.beginPath();
          ctx.arc(tx, ty, 2.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      } else if (type === 'b') {
        ctx.beginPath();
        ctx.moveTo(22.5, 15.2);
        ctx.lineTo(22.5, 20.6);
        ctx.moveTo(19.8, 18);
        ctx.lineTo(25.2, 18);
        ctx.strokeStyle = isWhite ? palette.pieceWhiteStroke : '#d0cbd8';
        ctx.lineWidth = 1.9;
        ctx.stroke();
      } else if (type === 'n') {
        ctx.fillStyle = isWhite ? palette.pieceWhiteStroke : '#d0cbd8';
        ctx.beginPath();
        ctx.arc(15, 15.5, 1.45, 0, Math.PI * 2);
        ctx.fill();
      }

      cache[`${color}${type}`] = c;
    }
  }
  return cache;
}

/**
 * Compute real legal attack/fork/check arrows from the just-moved piece.
 * Only called on the ~15 steps that actually appear in the video!
 */
function computeTacticalArrows(
  fenAfter: string,
  toSq: string,
  pieceType: string,
  moverColor: 'w' | 'b',
  isMate: boolean
): TactArrow[] {
  const arrows: TactArrow[] = [];
  try {
    const c = new Chess(fenAfter);
    const enemy: 'w' | 'b' = moverColor === 'w' ? 'b' : 'w';
    const parts = fenAfter.split(' ');
    parts[1] = moverColor;
    const probe = new Chess(parts.join(' '));
    const legalFromMoved = probe.moves({ square: toSq as Square, verbose: true });
    const addedTargets = new Set<string>();

    const enemyKing = findKingSquare(c, enemy);
    if (c.isCheck() && enemyKing) {
      if (legalFromMoved.some((m) => m.to === enemyKing)) {
        arrows.push({
          from: toSq,
          to: enemyKing,
          isKnight: pieceType === 'n',
          color: isMate ? '#ffffff' : '#ff4057',
        });
        addedTargets.add(enemyKing);
      }
    }

    const threats = legalFromMoved
      .filter((m) => m.captured && !addedTargets.has(m.to))
      .map((m) => ({
        to: m.to,
        val: PIECE_VALUES[m.captured || 'p'] || 1,
      }))
      .filter(
        (x) =>
          x.val >= 3 ||
          (pieceType === 'q' && (x.to === 'f7' || x.to === 'f2'))
      )
      .sort((a, b) => b.val - a.val);

    for (const th of threats) {
      if (arrows.length >= 2) break;
      if (addedTargets.has(th.to)) continue;
      addedTargets.add(th.to);
      arrows.push({
        from: toSq,
        to: th.to,
        isKnight: pieceType === 'n',
        color: '#ff4258',
      });
    }

    if (arrows.length === 0 && (pieceType === 'b' || pieceType === 'q')) {
      const soft = legalFromMoved.find(
        (m) =>
          m.captured &&
          (m.to === 'f7' || m.to === 'f2' || m.to === 'e5' || m.to === 'e4')
      );
      if (soft) {
        arrows.push({
          from: toSq,
          to: soft.to,
          isKnight: false,
          color: '#ff5268',
        });
      }
    }
  } catch {
    // ignore invalid probe positions
  }
  return arrows;
}

/** Draw sleek straight OR L-shaped tactical arrow using layered fast glow (no shadowBlur!) */
function drawTacticalArrow(
  ctx: CanvasRenderingContext2D,
  arrow: TactArrow,
  bx: number,
  by: number,
  sqSize: number,
  flipped: boolean,
  progress: number,
  alpha = 0.92
) {
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.05) return;

  const s1 = squareToXY(arrow.from, bx, by, sqSize, flipped);
  const s2 = squareToXY(arrow.to, bx, by, sqSize, flipped);
  const x1 = s1.x + sqSize / 2;
  const y1 = s1.y + sqSize / 2;
  const x2 = s2.x + sqSize / 2;
  const y2 = s2.y + sqSize / 2;
  const headLen = sqSize * 0.25;
  const headWidth = sqSize * 0.19;

  const drawPass = (lineW: number, passAlpha: number) => {
    ctx.save();
    ctx.globalAlpha = passAlpha;
    ctx.strokeStyle = arrow.color;
    ctx.fillStyle = arrow.color;
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (arrow.isKnight) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const elbowX = Math.abs(dx) > Math.abs(dy) ? x2 : x1;
      const elbowY = Math.abs(dx) > Math.abs(dy) ? y1 : y2;
      const seg1 = Math.hypot(elbowX - x1, elbowY - y1);
      const seg2 = Math.hypot(x2 - elbowX, y2 - elbowY);
      const total = seg1 + seg2;
      const cur = total * easeOutCubic(p);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      if (cur <= seg1) {
        const r = cur / Math.max(1, seg1);
        ctx.lineTo(lerp(x1, elbowX, r), lerp(y1, elbowY, r));
        ctx.stroke();
      } else {
        const r = Math.min(1, (cur - seg1) / Math.max(1, seg2));
        const tx = lerp(elbowX, x2, r);
        const ty = lerp(elbowY, y2, r);
        const angle = Math.atan2(y2 - elbowY, x2 - elbowX);
        ctx.lineTo(elbowX, elbowY);
        ctx.lineTo(
          tx - Math.cos(angle) * headLen * 0.55,
          ty - Math.sin(angle) * headLen * 0.55
        );
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(
          tx - headLen * Math.cos(angle - 0.55),
          ty - headLen * Math.sin(angle - 0.55)
        );
        ctx.lineTo(
          tx - headLen * Math.cos(angle + 0.55),
          ty - headLen * Math.sin(angle + 0.55)
        );
        ctx.closePath();
        ctx.fill();
      }
    } else {
      const ep = easeOutCubic(p);
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const sx = x1 + Math.cos(angle) * sqSize * 0.24;
      const sy = y1 + Math.sin(angle) * sqSize * 0.24;
      const tx = lerp(sx, x2 - Math.cos(angle) * sqSize * 0.2, ep);
      const ty = lerp(sy, y2 - Math.sin(angle) * sqSize * 0.2, ep);

      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(
        tx - Math.cos(angle) * headLen * 0.6,
        ty - Math.sin(angle) * headLen * 0.6
      );
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(
        tx - Math.cos(angle) * headLen - Math.sin(angle) * headWidth,
        ty - Math.sin(angle) * headLen + Math.cos(angle) * headWidth
      );
      ctx.lineTo(
        tx - Math.cos(angle) * headLen + Math.sin(angle) * headWidth,
        ty - Math.sin(angle) * headLen - Math.cos(angle) * headWidth
      );
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  };

  // Fast fake glow pass + crisp foreground pass
  drawPass(sqSize * 0.165, alpha * 0.28 * Math.min(1, p * 2));
  drawPass(sqSize * 0.09, alpha * Math.min(1, p * 2.2));
}

function getClassificationVisual(
  cls: MoveClassification | undefined,
  isMate: boolean,
  isCheck: boolean
): { sqColor: string; badgeBg: string; symbol: string; isStar?: boolean } | null {
  if (isMate) {
    return { sqColor: 'rgba(239, 56, 56, 0.72)', badgeBg: '#ef3838', symbol: '#' };
  }
  switch (cls) {
    case 'brilliant':
      return { sqColor: 'rgba(35, 229, 215, 0.68)', badgeBg: '#20c9be', symbol: '!!' };
    case 'great':
      return { sqColor: 'rgba(79, 163, 247, 0.56)', badgeBg: '#4c94e0', symbol: '!' };
    case 'best':
      return { sqColor: 'rgba(122, 209, 45, 0.56)', badgeBg: '#7bc42d', symbol: '★', isStar: true };
    case 'excellent':
      return { sqColor: 'rgba(122, 209, 45, 0.44)', badgeBg: '#81b64c', symbol: '★', isStar: true };
    case 'inaccuracy':
      return { sqColor: 'rgba(240, 190, 67, 0.58)', badgeBg: '#e8b636', symbol: '?!' };
    case 'mistake':
      return { sqColor: 'rgba(242, 140, 40, 0.6)', badgeBg: '#e88a24', symbol: '?' };
    case 'blunder':
      return { sqColor: 'rgba(239, 56, 56, 0.66)', badgeBg: '#e33b3b', symbol: '??' };
    default:
      if (isCheck) {
        return { sqColor: 'rgba(239, 56, 56, 0.42)', badgeBg: '#ef3838', symbol: '+' };
      }
      return { sqColor: 'rgba(232, 198, 92, 0.4)', badgeBg: '', symbol: '' };
  }
}

function drawCornerBadge(
  ctx: CanvasRenderingContext2D,
  sq: string,
  bx: number,
  by: number,
  sqSize: number,
  flipped: boolean,
  bgColor: string,
  symbol: string,
  popScale: number,
  isStar?: boolean
) {
  if (!symbol || !bgColor || popScale < 0.05) return;
  const pos = squareToXY(sq, bx, by, sqSize, flipped);
  const cx = pos.x + sqSize * 0.89;
  const cy = pos.y + sqSize * 0.11;
  const rad = sqSize * 0.2 * popScale;

  ctx.save();
  ctx.translate(cx, cy);
  // Fast dark rim shadow (zero shadowBlur!)
  ctx.beginPath();
  ctx.arc(0, 2, rad * 1.08, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, rad, 0, Math.PI * 2);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, rad * 0.12);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  if (isStar) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 === 0 ? rad * 0.6 : rad * 0.28;
      const px = Math.cos(ang) * rr;
      const py = Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.font = `900 ${Math.round(rad * (symbol.length > 1 ? 0.98 : 1.15))}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(symbol, 0, 1);
  }
  ctx.restore();
}

function drawCheckKingBadge(
  ctx: CanvasRenderingContext2D,
  kingSq: string,
  bx: number,
  by: number,
  sqSize: number,
  flipped: boolean,
  isMate: boolean,
  pulse: number
) {
  const pos = squareToXY(kingSq, bx, by, sqSize, flipped);
  ctx.save();
  ctx.fillStyle = isMate
    ? `rgba(239, 44, 44, ${(0.7 + pulse * 0.22).toFixed(2)})`
    : 'rgba(239, 44, 44, 0.56)';
  ctx.fillRect(pos.x, pos.y, sqSize, sqSize);
  ctx.restore();

  drawCornerBadge(
    ctx,
    kingSq,
    bx,
    by,
    sqSize,
    flipped,
    '#e82d3f',
    isMate ? '#' : '+',
    (isMate ? 1.1 : 0.96) + pulse * 0.14
  );
}

interface FeaturedMoment {
  stepIndex: number;
  kind: 'brilliant' | 'checkmate' | 'brilliant_mate';
  symbol: string;
  color: string;
  labelAr: string;
  labelEn: string;
  san: string;
}

function parseStepsAndClimax(input: HighlightGameInput) {
  const steps: ParsedStep[] = [];
  const resolvedClassifications = resolvePgnClassifications(
    input.pgn,
    input.classificationsByPly
  );
  const chess = new Chess();
  try {
    if (input.pgn?.trim()) {
      const loader = new Chess();
      loader.loadPgn(input.pgn.trim());
      const history = loader.history({ verbose: true });
      for (let i = 0; i < history.length; i++) {
        const m = history[i];
        const fenBefore = chess.fen();
        chess.move(m.san);
        const fenAfter = chess.fen();
        const isMate = m.san.includes('#');
        const isCheck = isMate || m.san.includes('+');
        const enemy: 'w' | 'b' = m.color === 'w' ? 'b' : 'w';
        const checkedKingSq = isCheck ? findKingSquare(chess, enemy) : null;

        steps.push({
          ply: i + 1,
          san: m.san,
          from: m.from,
          to: m.to,
          piece: m.piece,
          color: m.color,
          fenBefore,
          fenAfter,
          captured: m.captured,
          promotion: m.promotion,
          classification: resolvedClassifications[i + 1],
          isCheck,
          isMate,
          checkedKingSq,
          attackArrows: [],
        });
      }
    }
  } catch {
    // fallback empty
  }

  const brilliantIndices: number[] = [];
  const brilliantSans: string[] = [];
  let checkmateIndex = -1;
  let checkmateSan: string | null = null;
  for (let i = 0; i < steps.length; i++) {
    if (steps[i].classification === 'brilliant') {
      brilliantIndices.push(i);
      brilliantSans.push(steps[i].san);
    }
    if (steps[i].isMate) {
      checkmateIndex = i;
      checkmateSan = steps[i].san;
    }
  }

  const featuredMoments: FeaturedMoment[] = [];
  for (const bIdx of brilliantIndices) {
    const s = steps[bIdx];
    const isAlsoMate = bIdx === checkmateIndex;
    featuredMoments.push({
      stepIndex: bIdx,
      kind: isAlsoMate ? 'brilliant_mate' : 'brilliant',
      symbol: isAlsoMate ? '!!#' : '!!',
      color: '#23e5d7',
      labelAr: isAlsoMate ? 'برلينت كش مات!!' : 'نقلة عبقرية!!',
      labelEn: isAlsoMate ? 'BRILLIANT MATE!!' : 'BRILLIANT!!',
      san: s.san,
    });
  }
  if (checkmateIndex >= 0 && !brilliantIndices.includes(checkmateIndex)) {
    const s = steps[checkmateIndex];
    featuredMoments.push({
      stepIndex: checkmateIndex,
      kind: 'checkmate',
      symbol: '#',
      color: '#ef3838',
      labelAr: 'كش مات!',
      labelEn: 'CHECKMATE!',
      san: s.san,
    });
  }

  let climaxIndex = Math.max(0, steps.length - 1);
  let bestScore = -1;
  for (let i = 0; i < steps.length; i++) {
    const s = steps[i];
    let score = 1 + (i / Math.max(1, steps.length)) * 2;
    if (s.classification === 'brilliant') score += 100;
    else if (s.isMate) score += 92;
    else if (s.classification === 'great') score += 65;
    else if (s.captured === 'q') score += 55;
    else if (s.promotion) score += 50;
    else if (s.isCheck) score += 26;
    else if (s.captured) score += 14;
    if (score >= bestScore) {
      bestScore = score;
      climaxIndex = i;
    }
  }

  const resolvedClimax = brilliantIndices.length > 0 ? brilliantIndices[0] : climaxIndex;
  const firstMomentIdx = featuredMoments[0]?.stepIndex ?? resolvedClimax;
  const startStepIdx = steps.length <= 15 ? 0 : Math.max(0, firstMomentIdx - 12);

  // Compute tactical arrows ONLY for displayed steps (super fast even on 120-move PGNs!)
  const arrowTargets = new Set<number>();
  for (let i = startStepIdx; i <= firstMomentIdx && i < steps.length; i++) {
    arrowTargets.add(i);
  }
  brilliantIndices.forEach((idx) => arrowTargets.add(idx));
  if (checkmateIndex >= 0) arrowTargets.add(checkmateIndex);
  arrowTargets.forEach((idx) => {
    const s = steps[idx];
    if (s) {
      s.attackArrows = computeTacticalArrows(
        s.fenAfter,
        s.to,
        s.piece,
        s.color,
        s.isMate
      );
    }
  });

  const hasBrilliant = brilliantIndices.length > 0;
  const hasMate = checkmateIndex >= 0;

  let headlineAr = 'لقطة شطرنج أسطورية';
  let headlineEn = 'INSANE CHESS EDIT';
  if (hasBrilliant && hasMate) {
    headlineAr = 'برلينت وكش مات!!';
    headlineEn = 'BRILLIANT & CHECKMATE';
  } else if (hasBrilliant) {
    headlineAr = brilliantIndices.length > 1 ? `${brilliantIndices.length}× نقلة عبقرية!!` : 'التضحية العبقرية!!';
    headlineEn = brilliantIndices.length > 1 ? `${brilliantIndices.length}× BRILLIANT MOVES` : 'BRILLIANT SACRIFICE';
  } else if (hasMate) {
    headlineAr = input.result === 'loss' ? 'نهاية درامية' : 'عقوبة كش مات!';
    headlineEn = input.result === 'loss' ? 'BRUTAL CHECKMATE' : 'PUNISH WITH MATE';
  } else if (input.openingLabel) {
    headlineAr = input.openingLabel;
    headlineEn = input.openingLabel.toUpperCase();
  }

  return {
    steps,
    climaxIndex: resolvedClimax,
    startStepIdx,
    firstMomentIdx,
    brilliantIndices,
    brilliantSans,
    checkmateIndex,
    checkmateSan,
    featuredMoments,
    headlineAr,
    headlineEn,
  };
}

function getLatestMajorEvent(
  t: number,
  events: PhonkTrackData['analysis']['majorEvents']
) {
  let latest: PhonkTrackData['analysis']['majorEvents'][number] | null = null;
  let switchCount = 0;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    if (ev.time <= t) {
      latest = ev;
      if (ev.kind === 'switch') switchCount++;
    } else {
      break;
    }
  }
  return { ev: latest, age: latest ? t - latest.time : 999, switchCount };
}

function drawDustParticles(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  energy: number,
  count: number,
  tint: string
) {
  ctx.save();
  ctx.fillStyle = tint;
  for (let i = 0; i < count; i++) {
    const seed = (i + 1) * 97.31;
    const x = ((Math.sin(seed * 1.1) * 0.5 + 0.5) * width + Math.sin(t * 0.7 + seed) * 24 + width) % width;
    const y = (((Math.cos(seed * 0.73) * 0.5 + 0.5) * height) - t * (16 + (i % 5) * 9 + energy * 16) + height * 4) % height;
    const r = 1.2 + (i % 4) * 0.85 + energy * 0.9;
    const twinkle = 0.25 + 0.75 * Math.abs(Math.sin(t * (2.2 + (i % 3)) + seed));
    ctx.globalAlpha = twinkle * (0.48 + energy * 0.35);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBrilliantHeroAura(
  ctx: CanvasRenderingContext2D,
  sq: string,
  bx: number,
  by: number,
  sqSize: number,
  flipped: boolean,
  age: number,
  bassPulse: number
) {
  const pos = squareToXY(sq, bx, by, sqSize, flipped);
  const cx = pos.x + sqSize / 2;
  const cy = pos.y + sqSize / 2;
  const pulse = 1 + bassPulse * 0.14;

  // Cyan-magenta glowing tile base (no shadowBlur!)
  ctx.save();
  const baseGrad = ctx.createLinearGradient(pos.x, pos.y + sqSize, pos.x + sqSize, pos.y);
  baseGrad.addColorStop(0, '#00f2e1');
  baseGrad.addColorStop(0.55, '#c829f5');
  baseGrad.addColorStop(1, '#23e5d7');
  ctx.globalAlpha = 0.8 + bassPulse * 0.18;
  ctx.fillStyle = baseGrad;
  ctx.fillRect(pos.x, pos.y, sqSize, sqSize);

  ctx.fillStyle = 'rgba(255, 42, 180, 0.55)';
  ctx.fillRect(pos.x, pos.y + sqSize * 0.74, sqSize, sqSize * 0.14);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillRect(pos.x, pos.y + sqSize * 0.71, sqSize, sqSize * 0.03);
  ctx.restore();

  // Fast dual layered neon rings (soft outer alpha stroke + sharp inner stroke)
  ctx.save();
  const ringRad = sqSize * (0.76 + Math.min(0.28, age * 0.18)) * pulse;
  ctx.strokeStyle = 'rgba(232, 90, 255, 0.34)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, ringRad * 1.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#e85aff';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(44, 245, 232, 0.36)';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(cx, cy, ringRad * 0.82, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#2cf5e8';
  ctx.lineWidth = 4;
  ctx.stroke();

  if (age < 0.9) {
    const rp = age / 0.9;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1, (1 - rp) * 8);
    ctx.globalAlpha = (1 - rp) * 0.82;
    ctx.beginPath();
    ctx.arc(cx, cy, sqSize * 0.4 + rp * sqSize * 3.0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Sparkling star motes
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const ang = (i / 14) * Math.PI * 2 + age * 0.65;
    const dist = sqSize * (0.78 + (i % 3) * 0.36) + Math.sin(age * 4 + i) * sqSize * 0.08;
    const px = cx + Math.cos(ang) * dist;
    const py = cy + Math.sin(ang) * dist;
    const r = (i % 3 === 0 ? 4.4 : 2.6) * (0.75 + bassPulse * 0.55);
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#6cfcf2';
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export interface HighlightSession {
  width: number;
  height: number;
  duration: number;
  dropTime: number;
  brilliantSans: string[];
  checkmateSan: string | null;
  hasAudio: boolean;
  renderFrame: (ctx: CanvasRenderingContext2D, t: number) => void;
}

export async function createHighlightSession(
  input: HighlightGameInput,
  track: PhonkTrackData
): Promise<HighlightSession> {
  const width = 720;
  const height = 1280;
  const isAr = input.lang === 'ar';
  const pgnMeta = parsePgnMetadata(input.pgn);

  const playerName = pgnMeta.white || input.playerName;
  const opponentName = pgnMeta.black || input.opponentName;
  const playerElo = pgnMeta.whiteElo || input.playerElo;
  const opponentElo = pgnMeta.blackElo || input.opponentElo;
  const resolvedStyle: VideoStylePreset =
    input.videoStyle ||
    (input.boardTheme === 'green' ? 'editorial' : input.boardTheme || 'editorial');
  const palette = VIDEO_PALETTES[resolvedStyle] || VIDEO_PALETTES.editorial;
  const flipped = Boolean(input.flipped);

  const resolvedInput: HighlightGameInput = {
    ...input,
    playerName,
    opponentName,
    playerElo,
    opponentElo,
    result: pgnMeta.result || input.result,
    openingLabel:
      input.openingLabel ||
      (pgnMeta.opening
        ? pgnMeta.eco
          ? `${pgnMeta.eco} · ${pgnMeta.opening}`
          : pgnMeta.opening
        : undefined),
    opponentAvatarUrl:
      input.opponentAvatarUrl ||
      getKnownAvatarForPlayerName(opponentName) ||
      getKnownAvatarForPlayerName(playerName),
  };

  const parsed = parseStepsAndClimax(resolvedInput);
  const {
    steps,
    climaxIndex,
    startStepIdx,
    firstMomentIdx,
    brilliantIndices,
    brilliantSans,
    checkmateIndex,
    checkmateSan,
    headlineAr,
    headlineEn,
  } = parsed;

  const displayHeadline =
    input.customHeadline && input.customHeadline.trim().length > 0
      ? input.customHeadline.trim()
      : isAr
      ? headlineAr
      : headlineEn;

  // Build fast sprite cache once!
  const pieceSprites = buildPieceSpriteCache(palette, 112);

  const drawSpritePiece = (
    ctx: CanvasRenderingContext2D,
    type: string,
    color: 'w' | 'b',
    x: number,
    y: number,
    sqSize: number,
    alpha = 1,
    scaleMul = 1
  ) => {
    const sprite = pieceSprites[`${color}${type}`];
    if (!sprite) return;
    if (alpha < 0.99 || scaleMul !== 1) {
      ctx.save();
      ctx.globalAlpha = alpha;
      const drawSz = sqSize * scaleMul;
      const off = (drawSz - sqSize) / 2;
      ctx.drawImage(sprite, x - off, y - off, drawSz, drawSz);
      ctx.restore();
    } else {
      ctx.drawImage(sprite, x, y, sqSize, sqSize);
    }
  };

  // Load portrait (with 1.5s timeout so a slow network image NEVER stalls modal open!)
  let avatarImg: HTMLImageElement | null = null;
  if (resolvedInput.opponentAvatarUrl) {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await Promise.race([
        new Promise<void>((res, rej) => {
          img.onload = () => res();
          img.onerror = () => rej();
          img.src = resolvedInput.opponentAvatarUrl!;
        }),
        new Promise<void>((res) => setTimeout(res, 1500)),
      ]);
      if (img.complete && img.naturalWidth > 0) avatarImg = img;
    } catch {
      avatarImg = null;
    }
  }

  const buildupSteps = steps.slice(startStepIdx, firstMomentIdx + 1);
  const startFenBefore = buildupSteps[0]?.fenBefore || new Chess().fen();

  // Pre-render dreamy soft-focus intro board ONCE onto tiny offscreen canvas (0ms per frame!)
  const softIntroCanvas = document.createElement('canvas');
  softIntroCanvas.width = 160;
  softIntroCanvas.height = 160;
  const sCtx = softIntroCanvas.getContext('2d');
  if (sCtx) {
    const tinySq = 20;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const fileIdx = flipped ? 7 - c : c;
        const rankIdx = flipped ? r : 7 - r;
        sCtx.fillStyle = (fileIdx + rankIdx) % 2 === 1 ? palette.light : palette.dark;
        sCtx.fillRect(c * tinySq, r * tinySq, tinySq, tinySq);
      }
    }
    const rows = startFenBefore.split(' ')[0].split('/');
    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') f += parseInt(ch, 10);
        else {
          const sq = `${String.fromCharCode(97 + f)}${8 - r}`;
          const color: 'w' | 'b' = ch === ch.toUpperCase() ? 'w' : 'b';
          const pos = squareToXY(sq, 0, 0, tinySq, flipped);
          drawSpritePiece(sCtx, ch.toLowerCase(), color, pos.x, pos.y, tinySq, 0.88, 1);
          f++;
        }
      }
    }
  }

  const dropTime = track.dropTime;
  const introEnd = Math.min(1.65, Math.max(1.0, dropTime * 0.28));
  const outroStart = Math.max(dropTime + 2.4, track.duration - 2.0);
  const hasSeparateMate =
    checkmateIndex >= 0 &&
    brilliantIndices.length > 0 &&
    !brilliantIndices.includes(checkmateIndex);
  let mateRevealTime = Infinity;
  if (hasSeparateMate) {
    const rawTarget = dropTime + Math.max(1.3, (outroStart - dropTime) * 0.56);
    const snap = track.analysis.majorEvents.find(
      (ev) =>
        ev.kind !== 'breakdown' &&
        ev.time >= dropTime + 1.0 &&
        ev.time <= outroStart - 1.0 &&
        Math.abs(ev.time - rawTarget) < 1.15
    );
    mateRevealTime = snap ? snap.time : rawTarget;
  }

  const debrisSeeds = Array.from({ length: 14 }, (_, i) => {
    const ang = (i / 14) * Math.PI * 2 + (i % 3) * 0.21;
    const speed = 1.35 + (i % 4) * 0.68;
    const size = 0.08 + (i % 3) * 0.045;
    const spin = (i % 2 === 0 ? 1 : -1) * (4 + (i % 4) * 2.1);
    return { ang, speed, size, spin };
  });

  const drawBoardStage = (
    ctx: CanvasRenderingContext2D,
    boardSize: number,
    bx: number,
    by: number,
    fenToRender: string,
    step: ParsedStep | null,
    stepAge: number,
    stepDur: number,
    isHeroBrilliant: boolean,
    heroAge: number,
    bassPulse: number,
    inMatePhase: boolean
  ) => {
    const sqSize = boardSize / 8;

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const fileIdx = flipped ? 7 - col : col;
        const rankIdx = flipped ? row : 7 - row;
        ctx.fillStyle = (fileIdx + rankIdx) % 2 === 1 ? palette.light : palette.dark;
        ctx.fillRect(bx + col * sqSize, by + row * sqSize, sqSize + 0.5, sqSize + 0.5);
      }
    }

    const vis = step
      ? getClassificationVisual(step.classification, step.isMate, step.isCheck)
      : null;

    if (step && vis) {
      const fromPos = squareToXY(step.from, bx, by, sqSize, flipped);
      const toPos = squareToXY(step.to, bx, by, sqSize, flipped);
      ctx.save();
      ctx.fillStyle = vis.sqColor;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(fromPos.x, fromPos.y, sqSize, sqSize);
      ctx.globalAlpha = isHeroBrilliant ? 0.92 : 0.78;
      ctx.fillRect(toPos.x, toPos.y, sqSize, sqSize);
      ctx.restore();
    }

    if (step && isHeroBrilliant) {
      drawBrilliantHeroAura(ctx, step.to, bx, by, sqSize, flipped, heroAge, bassPulse);
    }

    if (step?.checkedKingSq) {
      drawCheckKingBadge(
        ctx,
        step.checkedKingSq,
        bx,
        by,
        sqSize,
        flipped,
        step.isMate || inMatePhase,
        bassPulse
      );
    }

    const moveAnimDur = Math.min(0.32, Math.max(0.14, stepDur * 0.58));
    const moveProg = step ? easeOutExpo(stepAge / moveAnimDur) : 1;
    const isMoving = Boolean(step && moveProg < 0.995);

    const staticFen = isMoving && step ? step.fenBefore : fenToRender;
    const rows = staticFen.split(' ')[0].split('/');

    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          f += parseInt(ch, 10);
        } else {
          const sq = `${String.fromCharCode(97 + f)}${8 - r}`;
          if (isMoving && step && sq === step.from) {
            f++;
            continue;
          }
          if (isMoving && step && step.captured && sq === step.to && moveProg > 0.65) {
            f++;
            continue;
          }
          const color: 'w' | 'b' = ch === ch.toUpperCase() ? 'w' : 'b';
          const pos = squareToXY(sq, bx, by, sqSize, flipped);
          const isHeroPiece = Boolean(isHeroBrilliant && step && sq === step.to);
          drawSpritePiece(
            ctx,
            ch.toLowerCase(),
            color,
            pos.x,
            pos.y,
            sqSize,
            1,
            isHeroPiece ? 1.07 + bassPulse * 0.1 : 1
          );
          f++;
        }
      }
    }

    // Sliding moving piece + fast 2-layer motion ghost trail
    if (isMoving && step) {
      const p1 = squareToXY(step.from, bx, by, sqSize, flipped);
      const p2 = squareToXY(step.to, bx, by, sqSize, flipped);
      const movedType = step.promotion || step.piece;

      for (let g = 2; g >= 1; g--) {
        const gp = Math.max(0, moveProg - g * 0.1);
        drawSpritePiece(
          ctx,
          movedType,
          step.color,
          lerp(p1.x, p2.x, gp),
          lerp(p1.y, p2.y, gp),
          sqSize,
          0.16 * (3 - g) * (1 - moveProg * 0.5),
          1
        );
      }

      drawSpritePiece(
        ctx,
        movedType,
        step.color,
        lerp(p1.x, p2.x, moveProg),
        lerp(p1.y, p2.y, moveProg),
        sqSize,
        1,
        1 + Math.sin(moveProg * Math.PI) * 0.16
      );
    }

    // Capture shatter burst
    if (step && step.captured) {
      const burstAge = stepAge - moveAnimDur * 0.62;
      if (burstAge > 0 && burstAge < 0.5) {
        const bp = burstAge / 0.5;
        const pos = squareToXY(step.to, bx, by, sqSize, flipped);
        const cx = pos.x + sqSize / 2;
        const cy = pos.y + sqSize / 2;
        ctx.save();
        for (let i = 0; i < debrisSeeds.length; i++) {
          const d = debrisSeeds[i];
          const dist = d.speed * sqSize * bp * 1.1;
          const dx = Math.cos(d.ang) * dist;
          const dy = Math.sin(d.ang) * dist + bp * bp * sqSize * 0.42;
          const s = d.size * sqSize * (1 - bp * 0.6);
          ctx.globalAlpha = Math.max(0, 1 - bp * 1.08);
          ctx.fillStyle = isHeroBrilliant
            ? i % 2 === 0
              ? '#2cf5e8'
              : '#ffffff'
            : i % 3 === 0
            ? '#f7d89a'
            : i % 3 === 1
            ? '#d4a66a'
            : '#ffffff';
          ctx.fillRect(cx + dx - s / 2, cy + dy - s / 2, s, s);
        }
        ctx.restore();
      }
    }

    // Tactical attack/fork arrows
    if (step && step.attackArrows.length > 0 && stepAge > moveAnimDur * 0.4) {
      const arrowProg = Math.min(1, (stepAge - moveAnimDur * 0.4) / 0.24);
      for (const arr of step.attackArrows) {
        drawTacticalArrow(ctx, arr, bx, by, sqSize, flipped, arrowProg, step.isMate ? 0.96 : 0.88);
      }
    }

    // Crisp corner classification badge
    if (step && vis && vis.symbol && stepAge > moveAnimDur * 0.52) {
      const badgeAge = stepAge - moveAnimDur * 0.52;
      const spring =
        badgeAge < 0.14
          ? (badgeAge / 0.14) * 1.24
          : 1 + Math.max(0, 0.24 * (1 - (badgeAge - 0.14) / 0.16));
      const beatPop = isHeroBrilliant || step.isMate ? 1.18 + bassPulse * 0.2 : spring;
      drawCornerBadge(
        ctx,
        step.to,
        bx,
        by,
        sqSize,
        flipped,
        vis.badgeBg,
        vis.symbol,
        Math.min(1.4, beatPop),
        vis.isStar
      );
    }
  };

  const firstBlunder = steps.find(
    (s) =>
      s.classification === 'blunder' ||
      s.classification === 'mistake' ||
      s.classification === 'inaccuracy'
  );
  const heroStep =
    brilliantIndices.length > 0
      ? steps[brilliantIndices[0]]
      : steps[climaxIndex] || steps[0];

  // Pre-cache static background gradient & vignette gradients once!
  const renderFrame = (ctx: CanvasRenderingContext2D, rawTime: number) => {
    const t = Math.max(0, Math.min(track.duration, rawTime));
    const low = sampleEnvelope(track.analysis.lowEnv, track.analysis.frameStep, t);
    const mid = sampleEnvelope(track.analysis.midEnv, track.analysis.frameStep, t);
    const high = sampleEnvelope(track.analysis.highEnv, track.analysis.frameStep, t);
    const energy = sampleEnvelope(track.analysis.energyEnv, track.analysis.frameStep, t);

    const bassPulse = getTransientPulse(t, track.analysis.bassHits, 0.22);
    const snarePulse = getTransientPulse(t, track.analysis.snareHits, 0.16);
    const snareCount = countBeforeSorted(track.analysis.snareHits, t);
    const { ev: lastEv, age: evAge, switchCount } = getLatestMajorEvent(
      t,
      track.analysis.majorEvents
    );
    const inBreakdown = Boolean(lastEv && lastEv.kind === 'breakdown' && evAge < 1.2);
    const inDrop = t >= dropTime && t < outroStart;
    const inOutro = t >= outroStart;
    const eventPulse =
      lastEv && lastEv.kind !== 'breakdown' && evAge < 0.7
        ? Math.pow(1 - evAge / 0.7, 2) * lastEv.intensity
        : 0;
    const isSwitchBurst = Boolean(lastEv && lastEv.kind === 'switch' && evAge < 0.85);
    const accentHex =
      switchCount > 0 ? SWITCH_COLORS[switchCount % SWITCH_COLORS.length] : palette.accent;

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, palette.bgTop);
    bg.addColorStop(0.5, '#18171c');
    bg.addColorStop(1, palette.bgBottom);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const boardSize = 720;
    const bx = 0;
    const by = (height - boardSize) / 2;

    // 1. INTRO HOOK CARD (ultra-fast pre-blurred offscreen canvas!)
    if (t < introEnd) {
      const p = t / Math.max(0.2, introEnd);
      const enter = easeOutCubic(Math.min(1, p * 3.5));
      const exitFade = p > 0.82 ? 1 - (p - 0.82) / 0.18 : 1;

      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(softIntroCanvas, bx, by, boardSize, boardSize);
      ctx.restore();

      const vig = ctx.createRadialGradient(width / 2, height / 2, 120, width / 2, height / 2, 680);
      vig.addColorStop(0, 'rgba(18,16,24,0.22)');
      vig.addColorStop(1, 'rgba(8,7,11,0.92)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);

      drawDustParticles(ctx, width, height, t, energy + 0.25, 36, '#ffffff');

      ctx.save();
      ctx.globalAlpha = enter * exitFade;
      ctx.translate(width / 2, height / 2 + (1 - enter) * 24);
      const introScale = 0.96 + enter * 0.04 + bassPulse * 0.035;
      ctx.scale(introScale, introScale);

      const iconY = -98;
      if (avatarImg) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(0, iconY, 64, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(avatarImg, -64, iconY - 64, 128, 128);
        ctx.restore();
        ctx.strokeStyle = '#23e5d7';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, iconY, 66, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        drawSpritePiece(
          ctx,
          firstBlunder?.piece || 'q',
          firstBlunder?.color || 'w',
          -148,
          iconY - 46,
          92,
          1,
          1
        );
        drawCornerBadge(
          ctx,
          'a8',
          -138,
          iconY - 46,
          86,
          false,
          '#f0be43',
          firstBlunder?.classification === 'blunder' ? '??' : '?!',
          1.15
        );

        drawSpritePiece(
          ctx,
          heroStep?.piece || 'n',
          heroStep?.color || 'b',
          56,
          iconY - 46,
          92,
          1,
          1
        );
        drawCornerBadge(ctx, 'a8', 66, iconY - 46, 86, false, '#20c9be', '!!', 1.18);
      }

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '900 44px "Cairo", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255, 61, 92, 0.32)';
      ctx.fillText(displayHeadline, 0, 29);
      const titleGrad = ctx.createLinearGradient(0, -10, 0, 56);
      titleGrad.addColorStop(0, '#ff6a7b');
      titleGrad.addColorStop(1, '#ff3d5c');
      ctx.fillStyle = titleGrad;
      ctx.fillText(displayHeadline, 0, 26);

      ctx.font = '700 23px "Cairo", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = '#48e8dd';
      const subText = resolvedInput.openingLabel
        ? `${playerName} vs ${opponentName} · ${resolvedInput.openingLabel}`
        : `${playerName}  VS  ${opponentName}`;
      ctx.fillText(subText.slice(0, 48), 0, 82);
      ctx.restore();
      return;
    }

    // 2. Active step lookup
    let currentStep: ParsedStep | null = null;
    let displayFen = startFenBefore;
    let stepAge = 1;
    let stepDur = 0.55;
    let isHeroBrilliant = false;
    let heroAge = 0;
    const inMateFinale = hasSeparateMate && t >= mateRevealTime && checkmateIndex >= 0;

    if (t < dropTime && buildupSteps.length > 0) {
      const span = Math.max(0.25, dropTime - introEnd);
      const count = buildupSteps.length;
      stepDur = span / Math.max(1, count);
      const rawIdx = Math.min(count - 1, Math.floor((t - introEnd) / stepDur));
      stepAge = Math.max(0, t - introEnd - rawIdx * stepDur);
      currentStep = buildupSteps[rawIdx];
      displayFen = currentStep.fenAfter;
      isHeroBrilliant = currentStep.classification === 'brilliant';
      heroAge = stepAge;
    } else if (inMateFinale) {
      currentStep = steps[checkmateIndex] || steps[steps.length - 1] || null;
      displayFen = currentStep?.fenAfter || startFenBefore;
      stepDur = Math.max(0.8, outroStart - mateRevealTime);
      stepAge = Math.max(0, t - mateRevealTime);
      isHeroBrilliant = Boolean(currentStep?.classification === 'brilliant');
      heroAge = stepAge;
    } else if (brilliantIndices.length > 1 && t >= dropTime && t < mateRevealTime) {
      const endWin = Number.isFinite(mateRevealTime) ? mateRevealTime : outroStart;
      const winDur = Math.max(0.6, endWin - dropTime);
      const sliceDur = winDur / brilliantIndices.length;
      const bOrder = Math.min(
        brilliantIndices.length - 1,
        Math.floor((t - dropTime) / sliceDur)
      );
      const bIdx = brilliantIndices[bOrder];
      currentStep = steps[bIdx] || steps[climaxIndex];
      displayFen = currentStep?.fenAfter || startFenBefore;
      stepDur = sliceDur;
      stepAge = Math.max(0, t - dropTime - bOrder * sliceDur);
      isHeroBrilliant = true;
      heroAge = stepAge;
    } else {
      currentStep = steps[climaxIndex] || steps[steps.length - 1] || null;
      displayFen = currentStep?.fenAfter || startFenBefore;
      stepDur = Math.max(0.8, outroStart - dropTime);
      stepAge = Math.max(0, t - dropTime);
      isHeroBrilliant = Boolean(currentStep?.classification === 'brilliant');
      heroAge = stepAge;
    }

    // 3. Cinema Virtual Camera
    let targetZoom = 1.02 + bassPulse * (inDrop ? 0.045 : 0.02);
    let targetFocusX = width / 2;
    let targetFocusY = height / 2;
    let targetTilt = 0;

    const sqSize = boardSize / 8;
    if (inBreakdown) {
      targetZoom = 0.98;
    } else if (isHeroBrilliant && inDrop && currentStep) {
      const pos = squareToXY(currentStep.to, bx, by, sqSize, flipped);
      targetFocusX = pos.x + sqSize / 2;
      targetFocusY = pos.y + sqSize / 2;
      const zIn = easeInOutCubic(Math.min(1, heroAge / 0.34));
      targetZoom = lerp(1.06, 1.66, zIn) + bassPulse * 0.075;
      targetTilt = -0.04 * zIn + (snareCount % 2 === 0 ? 1 : -1) * snarePulse * 0.016;
    } else if (inMateFinale && currentStep?.checkedKingSq) {
      const pos = squareToXY(currentStep.checkedKingSq, bx, by, sqSize, flipped);
      targetFocusX = pos.x + sqSize / 2;
      targetFocusY = pos.y + sqSize / 2;
      const zIn = easeInOutCubic(Math.min(1, stepAge / 0.32));
      targetZoom = lerp(1.12, 1.52, zIn) + bassPulse * 0.06;
      targetTilt = 0.026 * zIn;
    } else if (
      currentStep &&
      (currentStep.isCheck ||
        currentStep.captured === 'q' ||
        currentStep.classification === 'great' ||
        currentStep.attackArrows.length >= 2)
    ) {
      const pos = squareToXY(currentStep.to, bx, by, sqSize, flipped);
      targetFocusX = lerp(width / 2, pos.x + sqSize / 2, 0.42);
      targetFocusY = lerp(height / 2, pos.y + sqSize / 2, 0.42);
      targetZoom = 1.15 + bassPulse * 0.04;
      targetTilt = (currentStep.ply % 2 === 0 ? 1 : -1) * 0.015;
    } else if (currentStep) {
      const pos = squareToXY(currentStep.to, bx, by, sqSize, flipped);
      targetFocusX = lerp(width / 2, pos.x + sqSize / 2, 0.16);
      targetFocusY = lerp(height / 2, pos.y + sqSize / 2, 0.16);
    }

    const shakeAmt =
      bassPulse * (inDrop ? 8 : 3) + eventPulse * 12 + (isSwitchBurst ? 6 : 0);
    const shakeX = Math.sin(t * 72) * shakeAmt;
    const shakeY = Math.cos(t * 64) * shakeAmt;

    const clampX = Math.max(
      width / (2 * targetZoom),
      Math.min(width - width / (2 * targetZoom), targetFocusX)
    );
    const clampY = Math.max(
      by + (boardSize / (2 * targetZoom)) * 0.35,
      Math.min(by + boardSize - (boardSize / (2 * targetZoom)) * 0.35, targetFocusY)
    );

    ctx.save();
    ctx.translate(width / 2 + shakeX, height / 2 + shakeY);
    ctx.rotate(targetTilt);
    ctx.scale(targetZoom, targetZoom);
    ctx.translate(-clampX, -clampY);

    ctx.fillStyle = isHeroBrilliant && inDrop ? 'rgba(35,229,215,0.28)' : 'rgba(0,0,0,0.45)';
    ctx.fillRect(bx - 6, by - 6, boardSize + 12, boardSize + 12);

    drawBoardStage(
      ctx,
      boardSize,
      bx,
      by,
      displayFen,
      currentStep,
      stepAge,
      stepDur,
      isHeroBrilliant && inDrop,
      heroAge,
      bassPulse,
      inMateFinale
    );

    ctx.restore();

    // 4. Radial vignette
    const vigInner = isHeroBrilliant && inDrop ? 160 : inMateFinale ? 190 : 280;
    const vigGrad = ctx.createRadialGradient(
      width / 2,
      height / 2,
      vigInner,
      width / 2,
      height / 2,
      740
    );
    vigGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vigGrad.addColorStop(
      1,
      isHeroBrilliant && inDrop
        ? 'rgba(10, 6, 18, 0.88)'
        : inMateFinale
        ? 'rgba(26, 4, 8, 0.86)'
        : palette.vignetteEdge
    );
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, width, height);

    drawDustParticles(
      ctx,
      width,
      height,
      t,
      energy + (isHeroBrilliant && inDrop ? 0.45 : 0),
      isHeroBrilliant && inDrop ? 44 : 22,
      isHeroBrilliant && inDrop ? '#aefdf7' : '#ffffff'
    );

    // 5. Minimal clean top match header (no watermark!)
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '800 22px "Cairo", "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(`${playerName}  vs  ${opponentName}`, width / 2, 76);
    ctx.fillStyle = '#a8a4b0';
    ctx.font = '700 17px "Plus Jakarta Sans", monospace';
    ctx.fillText(`${playerElo}  ·  ${opponentElo}`, width / 2, 108);
    ctx.restore();

    // 6. Kinetic bottom captions
    if (inOutro) {
      const op = easeOutCubic(Math.min(1, (t - outroStart) / 0.4));
      ctx.save();
      ctx.globalAlpha = op;
      ctx.textAlign = 'center';
      ctx.font = '900 50px "Cairo", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = isHeroBrilliant ? 'rgba(35,229,215,0.35)' : 'rgba(255,64,87,0.35)';
      const endTitle =
        resolvedInput.result === 'win'
          ? isAr
            ? 'انتصار · VICTORY'
            : 'VICTORY'
          : resolvedInput.result === 'draw'
          ? isAr
            ? 'تعادل · DRAW'
            : 'DRAW'
          : isAr
          ? 'نهاية المباراة'
          : 'GAME OVER';
      ctx.fillText(endTitle, width / 2, 1116);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(endTitle, width / 2, 1112);

      ctx.fillStyle = '#c8c5d0';
      ctx.font = '700 21px "Cairo", monospace';
      const brilTxt = brilliantSans.length
        ? `  ·  !! ${brilliantSans.slice(0, 2).join(', ')}`
        : '';
      const mateTxt = checkmateSan ? `  ·  # ${checkmateSan}` : '';
      ctx.fillText(
        `${steps.length} ${isAr ? 'نقلة' : 'moves'}${brilTxt}${mateTxt}`,
        width / 2,
        1160
      );
      ctx.restore();
    } else if (isHeroBrilliant && inDrop && currentStep) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.translate(width / 2, 1122);
      const pop = 1 + bassPulse * 0.14;
      ctx.scale(pop, pop);
      const split = bassPulse * 6 + snarePulse * 5;
      const cap = isAr
        ? `نقلة عبقرية!! ${currentStep.san}`
        : `BRILLIANT!! ${currentStep.san}`;
      ctx.font = '900 50px "Cairo", "Plus Jakarta Sans", system-ui, sans-serif';
      if (split > 2) {
        ctx.fillStyle = 'rgba(35, 229, 215, 0.72)';
        ctx.fillText(cap, -split, 0);
        ctx.fillStyle = 'rgba(255, 42, 180, 0.72)';
        ctx.fillText(cap, split, 0);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillText(cap, 0, 0);
      ctx.restore();
    } else if (inMateFinale && currentStep) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.translate(width / 2, 1122);
      const pop = 1 + bassPulse * 0.14;
      ctx.scale(pop, pop);
      ctx.font = '900 52px "Cairo", "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(239, 56, 56, 0.45)';
      const mateCap = isAr ? `كش مات! ${currentStep.san}` : `CHECKMATE! ${currentStep.san}`;
      ctx.fillText(mateCap, 0, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(mateCap, 0, 0);
      ctx.restore();
    } else if (currentStep) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '800 32px "Plus Jakarta Sans", monospace';
      ctx.fillText(currentStep.san, width / 2, 1125);
      ctx.restore();
    }

    // 7. Slim reactive audio bars
    const bars = 24;
    const bw = 11;
    const gap = 8;
    const totalW = bars * bw + (bars - 1) * gap;
    const startX = (width - totalW) / 2;
    const baseY = height - 28;
    ctx.save();
    for (let i = 0; i < bars; i++) {
      const dist = Math.abs(i - (bars - 1) / 2) / ((bars - 1) / 2);
      const band =
        dist < 0.35 ? low + bassPulse * 0.45 : dist < 0.7 ? mid + snarePulse * 0.35 : high;
      const h = Math.max(4, Math.min(44, 4 + band * 34 * (0.8 + 0.2 * Math.sin(t * 20 + i))));
      ctx.fillStyle = dist < 0.35 ? accentHex : '#ffffff';
      ctx.globalAlpha = inBreakdown ? 0.2 : 0.75;
      drawRoundedRect(ctx, startX + i * (bw + gap), baseY - h, bw, h, 3);
      ctx.fill();
    }
    ctx.restore();

    // 8. Beat impact flash
    if (t >= dropTime && t - dropTime < 0.16) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = Math.pow(1 - (t - dropTime) / 0.16, 2) * 0.72;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    } else if (inMateFinale && stepAge < 0.18) {
      ctx.save();
      ctx.fillStyle = '#ff4057';
      ctx.globalAlpha = Math.pow(1 - stepAge / 0.18, 2) * 0.42;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 9. Final fade-out
    if (t > track.duration - 0.55) {
      ctx.save();
      ctx.fillStyle = '#070609';
      ctx.globalAlpha = Math.min(1, (t - (track.duration - 0.55)) / 0.55);
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  };

  return {
    width,
    height,
    duration: track.duration,
    dropTime: track.dropTime,
    brilliantSans,
    checkmateSan,
    hasAudio: Boolean(track.buffer),
    renderFrame,
  };
}

function pickBestMimeType(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === 'undefined') {
    return { mimeType: '', ext: 'webm' };
  }
  // Prefer VP8/VP9 WebM first: dramatically more reliable than avc1 MP4 in MediaRecorder!
  const candidates = [
    { mimeType: 'video/webm;codecs=vp8,opus', ext: 'webm' },
    { mimeType: 'video/webm;codecs=vp9,opus', ext: 'webm' },
    { mimeType: 'video/webm', ext: 'webm' },
    { mimeType: 'video/mp4', ext: 'mp4' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: '', ext: 'webm' };
}

export async function exportHighlightVideo(
  session: HighlightSession,
  track: PhonkTrackData,
  onProgress: (pct: number) => void,
  signal?: AbortSignal
): Promise<{ blob: Blob; ext: string; mimeType: string; url: string }> {
  const canvas = document.createElement('canvas');
  canvas.width = session.width;
  canvas.height = session.height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const { mimeType, ext } = pickBestMimeType();
  const canvasStream = canvas.captureStream(30);

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  const dest = audioCtx.createMediaStreamDestination();
  const source = audioCtx.createBufferSource();
  if (!track.buffer) {
    void audioCtx.close().catch(() => {});
    throw new Error('No audio uploaded');
  }
  source.buffer = track.buffer;
  source.connect(dest);

  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(
    combinedStream,
    mimeType
      ? { mimeType, videoBitsPerSecond: 2_800_000, audioBitsPerSecond: 128_000 }
      : undefined
  );

  let resolveDone!: (blob: Blob) => void;
  let rejectDone!: (err: Error) => void;
  const donePromise = new Promise<Blob>((resolve, reject) => {
    resolveDone = resolve;
    rejectDone = reject;
  });

  let finalized = false;
  const finishBlob = () => {
    if (finalized) return;
    finalized = true;
    resolveDone(new Blob(chunks, { type: mimeType || 'video/webm' }));
  };

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };
  recorder.onerror = () => {
    if (!finalized) {
      finalized = true;
      rejectDone(new Error('MediaRecorder error'));
    }
  };
  recorder.onstop = finishBlob;

  if (audioCtx.state === 'suspended') {
    await Promise.race([
      audioCtx.resume().catch(() => {}),
      new Promise<void>((res) => setTimeout(res, 400)),
    ]);
  }

  // Render first frame before starting recorder so frame 0 is guaranteed crisp
  session.renderFrame(ctx, 0);
  recorder.start(250);
  const startWall = performance.now();
  try {
    source.start(0);
  } catch {
    // ignore start failure on restricted autoplay contexts
  }

  // Fixed-interval 30fps driver (never hangs when tab is throttled unlike rAF alone!)
  let timerId = 0;
  try {
    await new Promise<void>((resolve) => {
      timerId = window.setInterval(() => {
        if (signal?.aborted) {
          window.clearInterval(timerId);
          resolve();
          return;
        }
        const elapsed = (performance.now() - startWall) / 1000;
        if (elapsed >= session.duration) {
          session.renderFrame(ctx, session.duration);
          onProgress(100);
          window.clearInterval(timerId);
          resolve();
          return;
        }
        session.renderFrame(ctx, elapsed);
        onProgress(Math.min(99, Math.round((elapsed / session.duration) * 100)));
      }, 33);
    });
  } finally {
    window.clearInterval(timerId);
    try {
      source.stop();
    } catch {
      // ignore
    }
    if (recorder.state !== 'inactive') {
      try {
        recorder.requestData();
      } catch {
        // ignore
      }
      recorder.stop();
    }
    // Failsafe: never hang forever waiting for onstop in quirky browsers
    window.setTimeout(finishBlob, 2500);
    void audioCtx.close().catch(() => {});
  }

  if (signal?.aborted) {
    throw new Error('Cancelled');
  }

  const blob = await donePromise;
  if (blob.size < 100) {
    throw new Error('Empty video output');
  }
  const url = URL.createObjectURL(blob);
  return { blob, ext, mimeType: blob.type || mimeType || 'video/webm', url };
}
