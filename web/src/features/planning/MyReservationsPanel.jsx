import { printerById } from '../../lib/printers.js';
import { fmtDayLabel, fmtDuration, fmtTime } from '../../lib/time.js';
import { Btn } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { Icon } from '../../components/Icon.jsx';
import { Overlay, SectionHead } from '../../components/Overlay.jsx';
import { PushToggle } from '../../components/PushToggle.jsx';
import './planning.css';

export function MyReservationsPanel({ open, onClose, reservations, me, onCancel, push, onOpenInstall }) {
  if (!open) return null;

  const mine = reservations.filter(r => r.login === me.login);
  const upcoming = mine.filter(r => r.startMin + r.durationMin > 0).sort((a, b) => a.startMin - b.startMin);
  const past = mine.filter(r => r.startMin + r.durationMin <= 0).sort((a, b) => b.startMin - a.startMin);

  return (
    <Overlay
      variant="drawer"
      width={480}
      onClose={onClose}
      title="Mes réservations"
      subtitle={`${upcoming.length} à venir · ${past.length} dans l'historique`}
    >
      {push && push.status !== 'unsupported' && (
        <div className="push-card"><PushToggle push={push} onInstall={onOpenInstall} /></div>
      )}

      <section>
        <SectionHead title="À venir" count={upcoming.length} />
        <div className="list">
          {upcoming.length === 0
            ? <EmptyState icon="calendar" text="Aucune réservation à venir" />
            : upcoming.map(r => <ReservationRow key={r.id} r={r} onCancel={onCancel} />)}
        </div>
      </section>

      <section>
        <SectionHead title="Historique" count={past.length} />
        <div className="list">
          {past.length === 0
            ? <EmptyState icon="history" text="Pas encore d'impression terminée" />
            : past.map(r => <ReservationRow key={r.id} r={r} historic />)}
        </div>
      </section>
    </Overlay>
  );
}

function ReservationRow({ r, historic, onCancel }) {
  const printer = printerById(r.printerId);
  const isLive = r.startMin <= 0 && r.startMin + r.durationMin > 0;

  return (
    <div className={`mres${isLive ? ' mres--live' : ''}${historic ? ' mres--past' : ''}`} style={{ '--hue': printer.hue }}>
      <div className="mres__head">
        <span className="mres__printer">
          <span className="printer-swatch" />
          <span className="truncate">{printer.name}</span>
          <span className="subtle" style={{ fontWeight: 500, fontSize: 'var(--fs-xs)' }}>{printer.model.replace('Bambu Lab ', '')}</span>
        </span>
        {isLive && <span className="tag-live"><span className="dot dot--pulse" />en cours</span>}
      </div>
      <div className="mres__project">{r.project}</div>
      <div className="mres__foot">
        <span className="mres__when">
          <Icon name="clock" size={13} />
          {fmtTime(r.startMin)} - {fmtTime(r.startMin + r.durationMin)} · {fmtDayLabel(r.startMin)} · {fmtDuration(r.durationMin)}
        </span>
        {!historic && onCancel && (
          <Btn variant="danger" size="sm" icon="trash" onClick={() => onCancel(r.id)}>Annuler</Btn>
        )}
      </div>
    </div>
  );
}
