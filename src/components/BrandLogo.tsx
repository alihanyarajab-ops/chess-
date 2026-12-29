import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Original minimalist architectural monogram crest for ArabChess Arena.
 * Sleek stealth-black squircle bezel with razor-cut brushed-platinum twin spire ("A" / Sovereign Spire).
 * Completely distinct from previous octagon icon and zero resemblance to Chess.com.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 40, className = '' }) => {
  const uid = React.useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="ArabChess Arena Emblem"
    >
      <defs>
        <linearGradient id={`noir-${uid}`} x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e1e24" />
          <stop offset="48%" stopColor="#09090c" />
          <stop offset="100%" stopColor="#020203" />
        </linearGradient>
        <linearGradient id={`silver-${uid}`} x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="42%" stopColor="#d4d4d8" />
          <stop offset="78%" stopColor="#8b8b96" />
          <stop offset="100%" stopColor="#f4f4f5" />
        </linearGradient>
        <linearGradient id={`steel-${uid}`} x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#f4f4f5" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#52525b" stopOpacity="0.7" />
        </linearGradient>
      </defs>

      {/* Sculpted matte-black supercar squircle crest */}
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="16"
        fill={`url(#noir-${uid})`}
        stroke={`url(#silver-${uid})`}
        strokeWidth="2.2"
      />

      {/* Minimalist recessed chamfer hairline */}
      <rect
        x="8.5"
        y="8.5"
        width="47"
        height="47"
        rx="11.5"
        fill="none"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="1"
      />

      {/* Subtle top-left diagonal chess knight / tower facet line */}
      <line x1="18" y1="48" x2="32" y2="14" stroke="rgba(255,255,255,0.16)" strokeWidth="1" />

      {/* Iconic architectural twin-blade "A" Sovereign Spire monogram */}
      <path
        d="M32 13L18.5 47.5H25.2L32 28.8L38.8 47.5H45.5L32 13Z"
        fill={`url(#silver-${uid})`}
      />

      {/* Diagonal negative blade slash + platinum keystone diamond */}
      <polygon points="32,33.5 36.8,39.5 32,45.5 27.2,39.5" fill="#09090c" />
      <polygon points="32,35.8 34.7,39.5 32,43.2 29.3,39.5" fill={`url(#steel-${uid})`} />

      {/* Razor-clean horizontal pedestal rule */}
      <rect x="19" y="50" width="26" height="2.4" rx="1.2" fill={`url(#steel-${uid})`} />
    </svg>
  );
};

