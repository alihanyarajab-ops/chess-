import React from 'react';
import { MoveRecord } from '../types/chess';

interface EvalGraphProps {
  moves: MoveRecord[];
  activePly: number;
  onSelectPly: (ply: number) => void;
}

export const EvalGraph: React.FC<EvalGraphProps> = ({ moves, activePly, onSelectPly }) => {
  const width = 460;
  const height = 96;
  const midY = height / 2;

  const points = [
    { ply: 0, cp: 0 },
    ...moves.map((m) => ({
      ply: m.ply,
      cp: m.mateIn !== null ? (m.mateIn > 0 ? 1000 : -1000) : Math.max(-800, Math.min(800, m.evalCp)),
    })),
  ];

  const maxIdx = Math.max(1, points.length - 1);
  const toX = (i: number) => (i / maxIdx) * width;
  const toY = (cp: number) => midY - (cp / 850) * (midY - 6);

  const areaPath = [
    `M 0 ${midY}`,
    ...points.map((p, i) => `L ${toX(i).toFixed(1)} ${toY(p.cp).toFixed(1)}`),
    `L ${width} ${midY}`,
    'Z',
  ].join(' ');

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p.cp).toFixed(1)}`)
    .join(' ');

  const activeIdx = Math.max(0, Math.min(points.length - 1, activePly));

  return (
    <div className="w-full bg-[#21201d] rounded-md p-2 border border-white/5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-24 cursor-pointer"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const ply = Math.round(ratio * maxIdx);
          onSelectPly(ply);
        }}
        role="img"
        aria-label="Evaluation graph"
      >
        {/* Background black advantage area */}
        <rect x="0" y="0" width={width} height={height} fill="#3a3733" rx="3" />
        {/* White advantage area fill */}
        <path d={areaPath} fill="#f2f1ed" />
        {/* Center line */}
        <line x1="0" y1={midY} x2={width} y2={midY} stroke="#81b64c" strokeWidth="1" opacity="0.65" />
        {/* Evaluation line */}
        <path d={linePath} fill="none" stroke="#81b64c" strokeWidth="1.6" />
        {/* Active ply marker */}
        <line
          x1={toX(activeIdx)}
          y1="0"
          x2={toX(activeIdx)}
          y2={height}
          stroke="#f5a623"
          strokeWidth="2"
        />
        <circle
          cx={toX(activeIdx)}
          cy={toY(points[activeIdx].cp)}
          r="3.8"
          fill="#f5a623"
          stroke="#21201d"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
};
