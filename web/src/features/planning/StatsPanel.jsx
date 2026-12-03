import { PRINTERS } from '../../lib/printers.js';
import { fmtDuration, minToDate } from '../../lib/time.js';
import { Avatar } from '../../components/Avatar.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { Overlay, SectionHead } from '../../components/Overlay.jsx';
import './planning.css';

export function StatsPanel({ open, onClose, reservations }) {
  if (!open) return null;

  const printerStats = PRINTERS.map(p => {
    const res = reservations.filter(r => r.printerId === p.id);
    const totalMin = res.reduce((s, r) => s + r.durationMin, 0);
    return { printer: p, count: res.length, totalMin };
  }).sort((a, b) => b.count - a.count);

  const maxCount = Math.max(1, ...printerStats.map(s => s.count));

  // Heures de pointe (par tranche de 2h)
  const slotCounts = Array(12).fill(0);
  reservations.forEach(r => {
    const h = minToDate(r.startMin).getHours();
    slotCounts[Math.floor(h / 2)]++;
  });
  const maxSlot = Math.max(1, ...slotCounts);

  // Top utilisateurs
  const userMap = {};
  reservations.forEach(r => {
    if (!userMap[r.login]) userMap[r.login] = { first: r.firstName, last: r.lastName, name: `${r.firstName} ${r.lastName}`, count: 0, totalMin: 0 };
    userMap[r.login].count++;
    userMap[r.login].totalMin += r.durationMin;
  });
  const topUsers = Object.values(userMap).sort((a, b) => b.count - a.count).slice(0, 5);

  const totalReservations = reservations.length;
  const totalPrintMin = reservations.reduce((s, r) => s + r.durationMin, 0);

  return (
    <Overlay variant="drawer" width={520} onClose={onClose} title="Statistiques" subtitle="Sur l'ensemble des réservations chargées">
      <div className="kpis">
        <div className="kpi">
          <div className="kpi__value">{totalReservations}</div>
          <div className="kpi__label">réservations</div>
        </div>
        <div className="kpi">
          <div className="kpi__value">{fmtDuration(totalPrintMin)}</div>
          <div className="kpi__label">d'impression au total</div>
        </div>
      </div>

      <section>
        <SectionHead title="Utilisation par imprimante" />
        <div className="usage">
          {printerStats.map(({ printer, count, totalMin }) => (
            <div key={printer.id} style={{ '--hue': printer.hue }}>
              <div className="usage__head">
                <span className="usage__name"><span className="printer-swatch" />{printer.name}</span>
                <span className="muted tnum">{count} créneau{count > 1 ? 'x' : ''} · {fmtDuration(totalMin)}</span>
              </div>
              <div className="progress">
                <div className="progress__bar" style={{ width: `${(count / maxCount) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionHead title="Heures de pointe" />
        <div className="peaks" role="img" aria-label="Nombre de réservations par tranche de deux heures">
          {slotCounts.map((count, i) => (
            <div key={i} className="peaks__col" title={`${String(i * 2).padStart(2, '0')}h - ${String(i * 2 + 2).padStart(2, '0')}h : ${count}`}>
              <div className={`peaks__bar${count === maxSlot && count > 0 ? ' peaks__bar--max' : ''}`} style={{ height: `${Math.max(4, (count / maxSlot) * 76)}px` }} />
              <span className="peaks__label">{String(i * 2).padStart(2, '0')}h</span>
            </div>
          ))}
        </div>
      </section>

      <section>
        <SectionHead title="Top utilisateurs" />
        {topUsers.length === 0 ? (
          <EmptyState icon="user" text="Aucune réservation pour le moment." />
        ) : (
          <div className="list">
            {topUsers.map((u, i) => (
              <div key={u.name} className="row">
                <span className={`rank${i === 0 ? ' rank--1' : ''}`}>{i + 1}</span>
                <Avatar first={u.first || ''} last={u.last || ''} size={30} />
                <div className="row__main">
                  <div className="row__title">{u.name}</div>
                  <div className="row__sub">{u.count} réservation{u.count > 1 ? 's' : ''} · {fmtDuration(u.totalMin)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </Overlay>
  );
}
