/** Anneau de progression (0-1), pourcentage au centre. */
export function ProgressRing({ progress, size = 64, stroke = 7, color = 'var(--accent)', label, className = '' }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress || 0));
  return (
    <div className={`ring ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--ring-track, var(--surface-3))" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${circ * p} ${circ}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dasharray 1.2s var(--ease-out)' }}
        />
      </svg>
      <span className="ring__label tnum" style={{ fontSize: Math.max(11, Math.round(size * 0.24)) }}>
        {label ?? `${Math.round(p * 100)}%`}
      </span>
    </div>
  );
}
