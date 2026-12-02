import React from 'react';

interface ReadinessRingProps {
  score: number; // 0..100
  size?: number;
  strokeWidth?: number;
  showLabel?: boolean;
}

export const ReadinessRing: React.FC<ReadinessRingProps> = ({
  score,
  size = 34,
  strokeWidth = 3.2,
  showLabel = true,
}) => {
  const clamped = Math.min(100, Math.max(0, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 90
      ? '#2dd4bf'
      : clamped >= 65
        ? '#38bdf8'
        : clamped >= 35
          ? '#facc15'
          : '#94a3b8';

  return (
    <div
      title={`Finish Line Readiness: ${clamped}%`}
      style={{
        position: 'relative',
        width: size,
        height: size,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--overlay-2)"
          strokeWidth={strokeWidth}
        />
        {clamped > 0 && (
          <circle
            className="readiness-ring-arc"
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ color, transition: 'stroke-dashoffset 220ms var(--ease-out)' }}
          />
        )}
      </svg>
      {showLabel && (
        <span
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            // Optical centering: the trailing "%" glyph is lighter than the digits, so nudge the
            // whole label right by half its width to keep the number visually centered in the ring.
            paddingLeft: clamped === 100 ? 0 : size <= 30 ? '2px' : '3px',
            fontSize: clamped === 100 ? (size <= 30 ? '8px' : '9px') : size <= 30 ? '9px' : '10px',
            fontWeight: 700,
            lineHeight: 1,
            color: 'var(--text-main)',
            letterSpacing: '-0.04em',
            fontVariantNumeric: 'tabular-nums',
            pointerEvents: 'none',
          }}
        >
          {clamped}
          <span style={{ fontSize: '0.7em', fontWeight: 600, opacity: 0.6, marginLeft: '0.5px' }}>%</span>
        </span>
      )}
    </div>
  );
};
