export function StatePill({ state, compact = false }) {
  const map = {
    printing:         { label: 'En impression',        color: 'hsl(35, 72%, 36%)',  bg: 'hsl(40, 80%, 94%)'  },
    soon_available:   { label: 'Bientôt disponible',   color: 'hsl(210, 58%, 36%)', bg: 'hsl(210, 55%, 94%)' },
    soon_unavailable: { label: 'Bientôt indisponible', color: 'hsl(45, 62%, 36%)',  bg: 'hsl(50, 68%, 93%)'  },
    available:        { label: 'Disponible',           color: 'hsl(145, 50%, 30%)', bg: 'hsl(145, 42%, 93%)' },
    maintenance:      { label: 'En maintenance',       color: 'hsl(15, 62%, 38%)',  bg: 'hsl(15, 55%, 93%)'  },
    reserved:         { label: 'Réservé',              color: 'hsl(260, 60%, 36%)', bg: 'hsl(260, 50%, 94%)' },
    paused:           { label: 'En pause',             color: 'hsl(210, 55%, 38%)', bg: 'hsl(210, 45%, 93%)' },
    error:            { label: 'Erreur',               color: 'hsl(0, 62%, 38%)',   bg: 'hsl(0, 55%, 93%)'   },
    offline:          { label: 'Hors ligne',           color: '#777',               bg: '#eee'               },
  };
  const s = map[state] || map.available;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: compact ? '2px 7px' : '3px 9px',
      borderRadius: 999,
      background: s.bg, color: s.color,
      fontSize: compact ? 10.5 : 11.5, fontWeight: 500,
      letterSpacing: '0.005em',
      whiteSpace: 'nowrap',
    }}>
      <StatusDot state={state} size={6} pulse={false} />
      {s.label}
    </span>
  );
}

function StatusDot({ state, size = 8, pulse = true }) {
  const color =
    state === 'printing'         ? 'hsl(35, 75%, 58%)'  :
    state === 'soon_available'   ? 'hsl(210, 65%, 62%)' :
    state === 'soon_unavailable' ? 'hsl(45, 68%, 60%)'  :
    state === 'available'        ? 'hsl(145, 55%, 55%)' :
    state === 'reserved'         ? 'hsl(260, 60%, 36%)' :
    state === 'maintenance'      ? 'hsl(15, 68%, 58%)'  :
    '#888';
  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-block',
        width: size, height: size, borderRadius: '50%',
        background: color,
        boxShadow: `0 0 0 2px color-mix(in oklch, ${color} 25%, transparent)`,
      }}
    >
      {pulse && (state === 'printing' || state === 'soon_available') && (
        <span
          style={{
            position: 'absolute', inset: -3, borderRadius: '50%',
            background: color, opacity: 0.3,
            animation: 'qp-pulse 2s ease-out infinite',
          }}
        />
      )}
    </span>
  );
}
