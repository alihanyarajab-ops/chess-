import React, { useId } from 'react';
import { MoveClassification } from '../types/chess';

export interface ClassificationMeta {
  symbol: string;
  color: string;
  colorLight: string;
  colorDark: string;
  glow: string;
  squareTint: string;
  squareGlow: string;
  textColor: string;
  labelAr: string;
  labelEn: string;
}

export const CLASSIFICATION_META: Record<MoveClassification, ClassificationMeta> = {
  brilliant: {
    symbol: '!!',
    color: '#20c9be',
    colorLight: '#33e6d9',
    colorDark: '#16a399',
    glow: 'rgba(35, 229, 215, 0.58)',
    squareTint: 'rgba(35, 229, 215, 0.65)',
    squareGlow: '0 0 14px rgba(35, 229, 215, 0.55), inset 0 0 12px rgba(130, 255, 246, 0.45)',
    textColor: '#ffffff',
    labelAr: 'عبقرية (!!)',
    labelEn: 'Brilliant',
  },
  great: {
    symbol: '!',
    color: '#4c94e0',
    colorLight: '#6db2f7',
    colorDark: '#3674b8',
    glow: 'rgba(79, 163, 247, 0.54)',
    squareTint: 'rgba(79, 163, 247, 0.56)',
    squareGlow: '0 0 12px rgba(79, 163, 247, 0.48), inset 0 0 10px rgba(155, 207, 255, 0.35)',
    textColor: '#ffffff',
    labelAr: 'رائعة (!)',
    labelEn: 'Great',
  },
  best: {
    symbol: '★',
    color: '#7bc42d',
    colorLight: '#9be04a',
    colorDark: '#5d9b1d',
    glow: 'rgba(122, 209, 45, 0.56)',
    squareTint: 'rgba(122, 209, 45, 0.56)',
    squareGlow: '0 0 12px rgba(122, 209, 45, 0.48), inset 0 0 10px rgba(190, 245, 118, 0.38)',
    textColor: '#ffffff',
    labelAr: 'الأفضل',
    labelEn: 'Best',
  },
  excellent: {
    symbol: '✓',
    color: '#81b64c',
    colorLight: '#9ad05f',
    colorDark: '#639234',
    glow: 'rgba(122, 209, 45, 0.44)',
    squareTint: 'rgba(122, 209, 45, 0.44)',
    squareGlow: '0 0 10px rgba(122, 209, 45, 0.36), inset 0 0 8px rgba(185, 236, 120, 0.28)',
    textColor: '#ffffff',
    labelAr: 'ممتازة',
    labelEn: 'Excellent',
  },
  good: {
    symbol: '✓',
    color: '#84ad70',
    colorLight: '#9ec48b',
    colorDark: '#678c56',
    glow: 'rgba(132, 173, 112, 0.34)',
    squareTint: 'rgba(132, 173, 112, 0.38)',
    squareGlow: '0 0 8px rgba(132, 173, 112, 0.25)',
    textColor: '#ffffff',
    labelAr: 'جيدة',
    labelEn: 'Good',
  },
  book: {
    symbol: '▤',
    color: '#d5a47d',
    colorLight: '#e6bc99',
    colorDark: '#b4825b',
    glow: 'rgba(213, 164, 125, 0.42)',
    squareTint: 'rgba(213, 164, 125, 0.44)',
    squareGlow: '0 0 9px rgba(213, 164, 125, 0.32)',
    textColor: '#ffffff',
    labelAr: 'كتاب الافتتاح',
    labelEn: 'Book',
  },
  inaccuracy: {
    symbol: '?!',
    color: '#e8b636',
    colorLight: '#fbd05a',
    colorDark: '#c4931b',
    glow: 'rgba(240, 190, 67, 0.54)',
    squareTint: 'rgba(240, 190, 67, 0.58)',
    squareGlow: '0 0 12px rgba(240, 190, 67, 0.45), inset 0 0 10px rgba(255, 224, 128, 0.34)',
    textColor: '#ffffff',
    labelAr: 'غير دقيقة (؟!)',
    labelEn: 'Inaccuracy',
  },
  mistake: {
    symbol: '?',
    color: '#e88a24',
    colorLight: '#ffa746',
    colorDark: '#c46c10',
    glow: 'rgba(242, 140, 40, 0.56)',
    squareTint: 'rgba(242, 140, 40, 0.6)',
    squareGlow: '0 0 13px rgba(242, 140, 40, 0.48), inset 0 0 10px rgba(255, 190, 118, 0.35)',
    textColor: '#ffffff',
    labelAr: 'خطأ (؟)',
    labelEn: 'Mistake',
  },
  miss: {
    symbol: '×',
    color: '#ff6e5e',
    colorLight: '#ff9083',
    colorDark: '#d64c3e',
    glow: 'rgba(255, 110, 94, 0.52)',
    squareTint: 'rgba(255, 110, 94, 0.56)',
    squareGlow: '0 0 11px rgba(255, 110, 94, 0.42), inset 0 0 9px rgba(255, 168, 158, 0.3)',
    textColor: '#ffffff',
    labelAr: 'فرصة ضائعة',
    labelEn: 'Miss',
  },
  blunder: {
    symbol: '??',
    color: '#e33b3b',
    colorLight: '#ff5d5d',
    colorDark: '#b82222',
    glow: 'rgba(239, 56, 56, 0.64)',
    squareTint: 'rgba(239, 56, 56, 0.66)',
    squareGlow: '0 0 14px rgba(239, 56, 56, 0.55), inset 0 0 12px rgba(255, 128, 128, 0.38)',
    textColor: '#ffffff',
    labelAr: 'خطأ فادح (؟؟)',
    labelEn: 'Blunder',
  },
};

interface MoveBadgeProps {
  classification: MoveClassification;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showTooltip?: boolean;
}

/**
 * Glossy white-rimmed circular move classification badge matching the
 * highlight video style (vibrant saturated fill, crisp white outer rim,
 * subtle colored glow aura, and bold white inner glyph).
 */
export const MoveBadge: React.FC<MoveBadgeProps> = ({
  classification,
  size = 'xs',
  showTooltip = true,
}) => {
  const meta = CLASSIFICATION_META[classification];
  const px = size === 'lg' ? 36 : size === 'md' ? 28 : size === 'sm' ? 24 : 18;
  const isBoard = size === 'sm';
  const rimWidth = size === 'xs' ? 2.4 : 2.8;
  const uid = useId();
  const gradId = `mb-grad-${classification}-${size}-${uid}`;

  return (
    <span
      title={showTooltip ? `${meta.labelAr} · ${meta.labelEn}` : undefined}
      style={{
        width: isBoard ? '100%' : px,
        height: isBoard ? '100%' : px,
        boxShadow: isBoard
          ? `0 2px 8px rgba(0, 0, 0, 0.44), 0 0 11px ${meta.glow}`
          : `0 1px 4px rgba(0, 0, 0, 0.36), 0 0 6px ${meta.glow}`,
      }}
      className="relative inline-flex items-center justify-center rounded-full shrink-0 select-none"
    >
      <svg
        viewBox="0 0 36 36"
        aria-hidden="true"
        className="block w-full h-full"
      >
        <defs>
          <radialGradient id={gradId} cx="35%" cy="28%" r="78%">
            <stop offset="0%" stopColor={meta.colorLight} />
            <stop offset="68%" stopColor={meta.color} />
            <stop offset="100%" stopColor={meta.colorDark} />
          </radialGradient>
        </defs>

        {/* Glossy vibrant circle with crisp white outer rim matching reference video */}
        <circle
          cx="18"
          cy="18"
          r="16.4"
          fill={`url(#${gradId})`}
          stroke="rgba(255, 255, 255, 0.94)"
          strokeWidth={rimWidth}
        />

        {/* Crisp solid white glyphs */}
        {classification === 'brilliant' && (
          <g fill="#ffffff">
            <path d="M11 9.6h4.6l-.8 11.4h-3L11 9.6z" />
            <circle cx="13.3" cy="24.6" r="2.15" />
            <path d="M20.4 9.6H25l-.8 11.4h-3l-.8-11.4z" />
            <circle cx="22.7" cy="24.6" r="2.15" />
          </g>
        )}

        {classification === 'great' && (
          <g fill="#ffffff">
            <path d="M15.2 9h5.6l-1 12.2h-3.6L15.2 9z" />
            <circle cx="18" cy="25.2" r="2.45" />
          </g>
        )}

        {classification === 'best' && (
          <path
            d="M18 7.6l3 6.3 6.9.9-5 4.8 1.2 6.8L18 23.2l-6.1 3.2 1.2-6.8-5-4.8 6.9-.9L18 7.6z"
            fill="#ffffff"
          />
        )}

        {classification === 'excellent' && (
          <path
            d="M10.8 18.7l4.6 4.7 9.8-10.3"
            fill="none"
            stroke="#ffffff"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {classification === 'good' && (
          <path
            d="M11.4 18.6l4.2 4.3 9-9.4"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {classification === 'book' && (
          <g fill="#ffffff">
            <path d="M9.4 12c0-.6.5-1 1-1 2.5 0 4.9.6 6.7 1.9v11.9c-1.8-1.3-4.2-1.8-6.7-1.8-.5 0-1-.4-1-1V12z" />
            <path d="M26.6 12c0-.6-.5-1-1-1-2.5 0-4.9.6-6.7 1.9v11.9c1.8-1.3 4.2-1.8 6.7-1.8.5 0 1-.4 1-1V12z" />
          </g>
        )}

        {classification === 'inaccuracy' && (
          <text
            x="18"
            y="23.4"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontSize="15.2"
            fontWeight="900"
            letterSpacing="-1"
          >
            ?!
          </text>
        )}

        {classification === 'mistake' && (
          <text
            x="18"
            y="24.5"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontSize="19"
            fontWeight="900"
          >
            ?
          </text>
        )}

        {classification === 'miss' && (
          <path
            d="M12.4 12.4l11.2 11.2M23.6 12.4L12.4 23.6"
            stroke="#ffffff"
            strokeWidth="4.1"
            strokeLinecap="round"
          />
        )}

        {classification === 'blunder' && (
          <text
            x="18"
            y="23.4"
            textAnchor="middle"
            fill="#ffffff"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontSize="14.8"
            fontWeight="900"
            letterSpacing="-1.2"
          >
            ??
          </text>
        )}
      </svg>
    </span>
  );
};

interface CheckBadgeProps {
  isMate: boolean;
}

/**
 * White-rimmed crimson corner badge for checked (+) or mated (#) King squares,
 * matching the highlight video finale style.
 */
export const CheckBadge: React.FC<CheckBadgeProps> = ({ isMate }) => {
  const uid = useId();
  const gradId = isMate ? `cb-grad-mate-${uid}` : `cb-grad-check-${uid}`;
  return (
    <span
      style={{
        width: '100%',
        height: '100%',
        boxShadow: isMate
          ? '0 2px 10px rgba(0, 0, 0, 0.48), 0 0 14px rgba(239, 44, 44, 0.72)'
          : '0 2px 8px rgba(0, 0, 0, 0.42), 0 0 10px rgba(239, 44, 44, 0.56)',
      }}
      className="relative inline-flex items-center justify-center rounded-full shrink-0 select-none"
    >
      <svg viewBox="0 0 36 36" aria-hidden="true" className="block w-full h-full">
        <defs>
          <radialGradient id={gradId} cx="35%" cy="28%" r="78%">
            <stop offset="0%" stopColor="#ff5f6d" />
            <stop offset="68%" stopColor="#e82d3f" />
            <stop offset="100%" stopColor="#b91928" />
          </radialGradient>
        </defs>
        <circle
          cx="18"
          cy="18"
          r="16.4"
          fill={`url(#${gradId})`}
          stroke="rgba(255, 255, 255, 0.94)"
          strokeWidth="2.8"
        />
        <text
          x="18"
          y={isMate ? '24.2' : '24.6'}
          textAnchor="middle"
          fill="#ffffff"
          fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
          fontSize={isMate ? '19' : '22'}
          fontWeight="900"
        >
          {isMate ? '#' : '+'}
        </text>
      </svg>
    </span>
  );
};
