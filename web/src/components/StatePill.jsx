export const STATE_LABELS = {
  printing: 'En impression',
  soon_available: 'Bientôt disponible',
  soon_unavailable: 'Bientôt réservée',
  available: 'Disponible',
  maintenance: 'En maintenance',
  reserved: 'Réservée',
  paused: 'En pause',
  error: 'Erreur',
  offline: 'Hors ligne',
};

const PULSING = new Set(['printing', 'soon_available']);

export function StatePill({ state, compact = false, label }) {
  const key = STATE_LABELS[state] ? state : 'available';
  return (
    <span className={`pill st-${key}${compact ? ' pill--compact' : ''}`}>
      <StatusDot state={key} />
      {label ?? STATE_LABELS[key]}
    </span>
  );
}

export function StatusDot({ state, pulse = true, size }) {
  const key = STATE_LABELS[state] ? state : 'offline';
  return (
    <span
      className={`dot st-${key}${pulse && PULSING.has(key) ? ' dot--pulse' : ''}`}
      style={size ? { width: size, height: size } : undefined}
      aria-hidden="true"
    />
  );
}
