import React from 'react';
import { deleteReservation } from '../../api/reservations.js';
import { PRINTERS, printerById } from '../../lib/printers.js';
import { fmtDayLabel, fmtDuration, fmtTime } from '../../lib/time.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Btn, IconButton } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { MaintenanceCard } from './MaintenanceCard.jsx';
import { NetworkTable } from './NetworkTable.jsx';
import { PrinterControlCard } from './PrinterControlCard.jsx';

export function AdminPanel({ reservations, onReservationDeleted, onDeleteAllReservations, me, maintenanceMap = {}, telemetryMap = {}, onMaintenanceChange, onPrinterCommand }) {
  const [loading, setLoading] = React.useState(false);
  const [query, setQuery] = React.useState('');

  const handleDeleteReservation = async (id) => {
    if (confirm('Supprimer cette réservation ?')) {
      setLoading(true);
      const success = await deleteReservation(id);
      if (success) {
        onReservationDeleted(id);
      }
      setLoading(false);
    }
  };

  const handleDeleteAllReservations = async () => {
    if (!onDeleteAllReservations) return;
    setLoading(true);
    await onDeleteAllReservations();
    setLoading(false);
  };

  const q = query.trim().toLowerCase();
  const upcoming = reservations
    .filter(r => r.startMin + r.durationMin > 0)
    .filter(r => !q || `${r.firstName} ${r.lastName} ${r.login} ${r.project} ${printerById(r.printerId)?.name}`.toLowerCase().includes(q))
    .sort((a, b) => a.startMin - b.startMin);
  const activeMaintenance = PRINTERS.filter(p => maintenanceMap[p.id]).length;

  return (
    <main className="admin__main">
      <section>
        <div className="admin-section__head">
          <div>
            <h2 className="admin-section__title">Contrôle des impressions</h2>
            <p className="admin-section__sub">Mettre en pause, reprendre ou annuler une impression à distance.</p>
          </div>
        </div>
        <div className="admin-grid">
          {PRINTERS.map(printer => (
            <PrinterControlCard key={printer.id} printer={printer} telemetry={telemetryMap[printer.id] || null} onCommand={onPrinterCommand} />
          ))}
        </div>
      </section>

      <section>
        <div className="admin-section__head">
          <div>
            <h2 className="admin-section__title">Maintenance</h2>
            <p className="admin-section__sub">
              Une imprimante en maintenance ne peut plus être réservée.
              {activeMaintenance > 0 && <> {activeMaintenance} actuellement indisponible{activeMaintenance > 1 ? 's' : ''}.</>}
            </p>
          </div>
        </div>
        <div className="admin-grid">
          {PRINTERS.map(printer => (
            <MaintenanceCard key={printer.id} printer={printer} maintenance={maintenanceMap[printer.id] || null} me={me} onRefresh={onMaintenanceChange} />
          ))}
        </div>
      </section>

      <section>
        <div className="admin-section__head">
          <div>
            <h2 className="admin-section__title">Accès réseau</h2>
            <p className="admin-section__sub">IP, code d'accès LAN et numéro de série, remontés par le bridge.</p>
          </div>
        </div>
        <NetworkTable />
      </section>

      <section>
        <div className="admin-section__head">
          <div>
            <h2 className="admin-section__title">Réservations à venir</h2>
            <p className="admin-section__sub">{upcoming.length} réservation{upcoming.length > 1 ? 's' : ''}{q ? ' correspondant à la recherche' : ''}</p>
          </div>
          <Btn variant="danger" size="sm" icon="trash" onClick={handleDeleteAllReservations} disabled={loading || reservations.length === 0}>
            Tout supprimer
          </Btn>
        </div>

        <div className="card res-table">
          <div className="res-toolbar">
            <label className="search">
              <Icon name="search" size={15} />
              <span className="sr-only">Filtrer les réservations</span>
              <input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Filtrer par nom, projet, imprimante…" />
            </label>
          </div>

          {upcoming.length === 0 ? (
            <div className="res-empty">{q ? 'Aucun résultat' : 'Aucune réservation à venir'}</div>
          ) : (
            <div role="table" aria-label="Réservations à venir">
              <div className="res-row res-head" role="row">
                <span role="columnheader">Étudiant</span>
                <span role="columnheader">Créneau</span>
                <span role="columnheader">Imprimante · projet</span>
                <span role="columnheader" className="sr-only">Actions</span>
              </div>
              {upcoming.map(r => {
                const printer = printerById(r.printerId);
                return (
                  <div key={r.id} className="res-row" role="row">
                    <div className="res-row__who" role="cell">
                      <Avatar first={r.firstName} last={r.lastName} size={30} />
                      <div style={{ minWidth: 0 }}>
                        <div className="res-row__name truncate">{r.firstName} {r.lastName}</div>
                        <div className="res-row__login truncate">{r.login}</div>
                      </div>
                    </div>
                    <div className="res-row__when" role="cell">
                      {fmtTime(r.startMin)} - {fmtTime(r.startMin + r.durationMin)}
                      <small>{fmtDayLabel(r.startMin)} · {fmtDuration(r.durationMin)}</small>
                    </div>
                    <div className="res-row__printer" role="cell" style={{ '--hue': printer?.hue ?? 0 }}>
                      <span className="printer-swatch" />
                      <span className="truncate"><strong>{printer?.name}</strong> · {r.project}</span>
                    </div>
                    <div role="cell">
                      <IconButton icon="trash" label={`Supprimer la réservation de ${r.firstName} ${r.lastName}`} tone="danger" onClick={() => handleDeleteReservation(r.id)} disabled={loading} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
