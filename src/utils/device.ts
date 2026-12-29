export function isMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile|Opera Mini|IEMobile/i.test(navigator.userAgent);
  const narrowScreen = window.innerWidth < 900;
  return uaMobile || narrowScreen;
}

const PIECE_MAT_VAL: Record<string, number> = {
  P: 1,
  N: 3,
  B: 3,
  R: 5,
  Q: 9,
  K: 0,
  p: -1,
  n: -3,
  b: -3,
  r: -5,
  q: -9,
  k: 0,
};

// Fast O(64) FEN material delta without allocating a new Chess instance
export function fastMaterialDelta(fen: string): number {
  const boardPart = fen.split(' ')[0] || '';
  let delta = 0;
  for (let i = 0; i < boardPart.length; i++) {
    const ch = boardPart[i];
    const v = PIECE_MAT_VAL[ch];
    if (v) delta += v;
  }
  return delta;
}
