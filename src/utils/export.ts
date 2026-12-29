import { MoveRecord } from '../types/chess';

export function buildShareableAnalysisUrl(pgn: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('pgn', pgn.trim());
  url.hash = 'review';
  return url.toString();
}

export function extractPgnFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const pgn = params.get('pgn');
    return pgn && pgn.trim().length > 0 ? pgn.trim() : null;
  } catch {
    return null;
  }
}

export function buildTxtTranscript(pgn: string, fen: string, moves: MoveRecord[]): string {
  const lines = [
    'شطرنج العرب | ArabChess Arena — Game Export',
    `Date: ${new Date().toISOString()}`,
    `Final FEN: ${fen}`,
    '',
    'Moves & Evaluations:',
  ];
  moves.forEach((m) => {
    const evalStr = m.mateIn !== null ? `#${m.mateIn}` : `${(m.evalCp / 100).toFixed(2)}`;
    const badge = m.classification ? ` [${m.classification}]` : '';
    lines.push(`${m.moveNumber}.${m.color === 'b' ? '..' : ''} ${m.san}${badge} (${evalStr})`);
  });
  lines.push('', 'PGN:', pgn);
  return lines.join('\n');
}

export function buildJsonExport(pgn: string, fen: string, moves: MoveRecord[]): string {
  return JSON.stringify(
    {
      platform: 'ArabChess Arena',
      exportedAt: new Date().toISOString(),
      fen,
      pgn,
      moves: moves.map((m) => ({
        ply: m.ply,
        moveNumber: m.moveNumber,
        color: m.color,
        san: m.san,
        uci: m.uci,
        evalCp: m.evalCp,
        mateIn: m.mateIn,
        classification: m.classification,
        bestMoveSan: m.bestMoveSan,
      })),
    },
    null,
    2
  );
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}
