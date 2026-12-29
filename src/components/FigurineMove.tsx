import React from 'react';

type PieceKey = 'K' | 'Q' | 'R' | 'B' | 'N';

const PIECE_SET = new Set<string>(['K', 'Q', 'R', 'B', 'N']);

/**
 * Compact monochrome Chess.com-style figurine piece icon.
 * Renders cleanly across Android, iOS, Windows, and Linux without Unicode font fallback issues.
 */
const FigurineIcon: React.FC<{ piece: PieceKey; className?: string }> = ({
  piece,
  className = 'w-[14px] h-[14px]',
}) => {
  switch (piece) {
    case 'N':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M18 20H6v-2c0-1.2.6-2.2 1.6-2.8C9.8 13.9 11 12.1 11 10.2c-.8.6-1.7 1.1-2.8 1.3-.8.1-1.5-.3-1.8-1l-1-2.1c-.3-.7-.1-1.5.5-2L8.6 4c.4-.4.9-.6 1.4-.6.3 0 .5-.8.8-.8.5 0 .9.3 1.1.7 2.8.5 5.1 2.5 5.8 5.4.5 2 .3 4.2-.2 6.3.3.6.5 1.2.5 2v3zM9.2 6.8a.9.9 0 1 0 0 1.8.9.9 0 0 0 0-1.8z" />
        </svg>
      );
    case 'B':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="12" cy="4.2" r="1.8" />
          <path d="M12 6.4c-2.5 2.4-4.2 5.3-4.2 7.8 0 1.8 1 3.3 2.5 4.1H8.4c-1 0-1.9.7-2.2 1.7H17.8c-.3-1-1.2-1.7-2.2-1.7h-1.9c1.5-.8 2.5-2.3 2.5-4.1 0-2.5-1.7-5.4-4.2-7.8zm-.7 5h1.4v1.7h1.7v1.4h-1.7v1.7h-1.4v-1.7H9.6v-1.4h1.7v-1.7z" />
        </svg>
      );
    case 'R':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M5 4h3v2.4h2.5V4h3v2.4H16V4h3v4.5l-2 1.6v6.7l1.8 1.5V20H5.2v-1.7L7 16.8v-6.7L5 8.5V4z" />
        </svg>
      );
    case 'Q':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <circle cx="3.8" cy="7.5" r="1.5" />
          <circle cx="8" cy="5.8" r="1.5" />
          <circle cx="12" cy="4.8" r="1.6" />
          <circle cx="16" cy="5.8" r="1.5" />
          <circle cx="20.2" cy="7.5" r="1.5" />
          <path d="M4.4 9.5L7.3 16h9.4l2.9-6.5-3.4 2.5L15 7.9l-3 4.2-3-4.2-1.2 4.1-3.4-2.5zM6.5 17.5h11c.5 0 .9.4.9.9V20H5.6v-1.6c0-.5.4-.9.9-.9z" />
        </svg>
      );
    case 'K':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
          <path d="M11.2 2.2h1.6v2h2v1.6h-2v1.9c1.2-.8 2.6-1.1 3.9-.7 2.2.7 3.4 3 2.7 5.2-.5 1.7-1.7 3-2.9 4.3V18h1v2h-11v-2h1v-1.5c-1.2-1.3-2.4-2.6-2.9-4.3-.7-2.2.5-4.5 2.7-5.2 1.3-.4 2.7-.1 3.9.7V5.8h-2V4.2h2v-2z" />
        </svg>
      );
  }
};

interface FigurineMoveProps {
  san: string;
  active?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Formats SAN notation (e.g., "Nf3", "Qxh7+", "e8=Q#", "O-O") with Chess.com-style figurine piece glyphs.
 */
export const FigurineMove: React.FC<FigurineMoveProps> = ({
  san,
  active = false,
  size = 'sm',
  className = '',
}) => {
  if (!san) return null;

  const iconClass = size === 'md' ? 'w-[17px] h-[17px]' : 'w-[14px] h-[14px]';
  const glyphTint = active ? 'text-white' : 'text-[#dcd9d2]';

  // Leading piece glyph (e.g. "N" in "Nf3", "Q" in "Qxh7+")
  const first = san[0];
  const leadingPiece: PieceKey | null = PIECE_SET.has(first) ? (first as PieceKey) : null;
  const body = leadingPiece ? san.slice(1) : san;

  // Handle promotion piece glyph (e.g. "e8=Q+" -> "e8=" + [Queen icon] + "+")
  const promoMatch = body.match(/^([^=]+)=([QRBN])(.*)$/);

  return (
    <span
      dir="ltr"
      className={`inline-flex items-center gap-[1px] leading-none tracking-tight whitespace-nowrap ${className}`}
    >
      {leadingPiece && (
        <span className={`inline-flex items-center shrink-0 -ml-[1px] ${glyphTint}`}>
          <FigurineIcon piece={leadingPiece} className={iconClass} />
        </span>
      )}
      {promoMatch ? (
        <>
          <span>{promoMatch[1]}=</span>
          <span className={`inline-flex items-center shrink-0 ${glyphTint}`}>
            <FigurineIcon piece={promoMatch[2] as PieceKey} className={iconClass} />
          </span>
          {promoMatch[3] && <span>{promoMatch[3]}</span>}
        </>
      ) : (
        <span>{body}</span>
      )}
    </span>
  );
};
