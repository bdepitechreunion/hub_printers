import { printerById, printerColor } from '../../lib/printers.js';
import { fmtDayLabel, fmtDuration, fmtTime } from '../../lib/time.js';
import { theme } from '../../lib/theme.js';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';

export function MyReservationsPanel({ open, onClose, reservations, me, onCancel, dark }) {
  if (!open) return null;

  const mine = reservations.filter(r => r.login === me.login);
  const upcoming = mine.filter(r => r.startMin + r.durationMin > 0).sort((a, b) => a.startMin - b.startMin);
  const past = mine.filter(r => r.startMin + r.durationMin <= 0).sort((a, b) => b.startMin - a.startMin);

  const dialogBg = dark ? '#1c1c1e' : '#ffffff';
  const overlayBg = dark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.35)';
  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const border = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 90,
        background: overlayBg,
        backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        display: 'flex', justifyContent: 'flex-end',
        animation: 'qp-overlay-fade 0.2s ease',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(480px, 100%)', height: '100vh', overflow: 'auto',
          background: dialogBg, color: fg,
          borderLeft: `0.5px solid ${border}`,
          boxShadow: '-30px 0 80px rgba(0,0,0,0.15)',
          animation: 'qp-modal-in 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2)',
        }}
      >
        <div style={{ padding: '20px 24px', borderBottom: `0.5px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: dialogBg, zIndex: 1 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em' }}>Mes réservations</h2>
            <div style={{ fontSize: 12, color: sub, marginTop: 2 }}>
              {upcoming.length} à venir · {past.length} dans l'historique
            </div>
          </div>
          <button
            onClick={onClose}
            style={{
              width: 28, height: 28, borderRadius: 8, border: 'none',
              background: dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)', color: fg, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <Icon name="close" size={14} />
          </button>
        </div>

        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 28 }}>
          <Section title="À venir" sub={sub} count={upcoming.length}>
            {upcoming.length === 0 ? (
              <EmptyState icon="clock" text="Aucune réservation à venir" sub={sub} dark={dark} />
            ) : (
              upcoming.map(r => <ReservationRow key={r.id} r={r} dark={dark} onCancel={onCancel} />)
            )}
          </Section>

          <Section title="Historique" sub={sub} count={past.length}>
            {past.length === 0 ? (
              <EmptyState icon="history" text="Pas encore d'impression terminée" sub={sub} dark={dark} />
            ) : (
              past.map(r => <ReservationRow key={r.id} r={r} dark={dark} historic />)
            )}
          </Section>
        </div>
      </div>
    </div>
  );
}

function Section({ title, sub, count, children }) {
  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: sub, marginBottom: 12, display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span>{title}</span>
        <span style={{ fontWeight: 500, opacity: 0.6 }}>{count}</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {children}
      </div>
    </div>
  );
}

function ReservationRow({ r, dark, historic, onCancel }) {
  const printer = printerById(r.printerId);
  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const cardBg = dark ? 'rgba(255,255,255,0.03)' : '#fafafa';
  const border = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';

  const isLive = r.startMin <= 0 && r.startMin + r.durationMin > 0;

  return (
    <div style={{
      padding: 14, borderRadius: 12,
      border: `0.5px solid ${border}`,
      background: cardBg,
      display: 'flex', flexDirection: 'column', gap: 8,
      opacity: historic ? 0.7 : 1,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: printerColor(printer.hue), flexShrink: 0 }} />
          <span style={{ fontWeight: 600, fontSize: 13, letterSpacing: '0.005em' }}>{printer.name}</span>
          <span style={{ fontSize: 11, color: sub }}>· {printer.model}</span>
        </div>
        {isLive && (
          <span style={{ fontSize: 10.5, fontWeight: 600, color: 'oklch(0.55 0.18 25)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            ● en cours
          </span>
        )}
      </div>
      <div style={{ fontSize: 13, fontWeight: 500, color: fg }}>
        {r.project}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 11.5, color: sub, fontVariantNumeric: 'tabular-nums', display: 'flex', alignItems: 'center', gap: 6 }}>
          <Icon name="clock" size={12} />
          {fmtTime(r.startMin)}–{fmtTime(r.startMin + r.durationMin)} · {fmtDayLabel(r.startMin)} · {fmtDuration(r.durationMin)}
        </div>
        {!historic && onCancel && (
          <Btn variant="danger" size="sm" icon="trash" onClick={() => onCancel(r.id)}>Annuler</Btn>
        )}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
