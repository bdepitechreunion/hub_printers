import React from 'react';
import { clearMaintenance, setMaintenance } from '../../api/maintenance.js';
import { Btn } from '../../components/Button.jsx';
import { StatePill } from '../../components/StatePill.jsx';

export function MaintenanceCard({ printer, maintenance, me, onRefresh }) {
  const [expanded, setExpanded] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [returnAt, setReturnAt] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const id = React.useId();

  const isActive = !!maintenance;

  const handleSet = async (e) => {
    e?.preventDefault();
    if (!message.trim()) return;
    setLoading(true);
    // datetime-local donne l'heure locale sans fuseau → convertir en UTC ISO
    const returnAtUTC = returnAt ? new Date(returnAt).toISOString() : null;
    await setMaintenance(printer.id, message.trim(), returnAtUTC, me);
    onRefresh?.();
    setExpanded(false);
    setMessage('');
    setReturnAt('');
    setLoading(false);
  };

  const handleClear = async () => {
    setLoading(true);
    await clearMaintenance(printer.id);
    onRefresh?.();
    setLoading(false);
  };

  return (
    <div className={`card maint${isActive ? ' maint--active' : ''}`} style={{ '--hue': printer.hue }}>
      <div className="maint__head">
        <span className="printer-swatch" />
        <span className="maint__name">{printer.name}</span>
        {isActive && <StatePill state="maintenance" compact label="Maintenance" />}
      </div>

      {isActive ? (
        <>
          <div>
            <div className="maint__msg">{maintenance.message}</div>
            {maintenance.return_at && (
              <div className="maint__return">
                Retour : {new Date(maintenance.return_at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
          </div>
          <Btn variant="secondary" size="sm" full icon="check" disabled={loading} onClick={handleClear}>
            {loading ? 'Mise à jour…' : 'Lever la maintenance'}
          </Btn>
        </>
      ) : expanded ? (
        <form onSubmit={handleSet}>
          <label htmlFor={`${id}-msg`}>Raison</label>
          <textarea
            id={`${id}-msg`}
            className="field"
            autoFocus
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Buse bouchée, calibration…"
            rows={2}
          />
          <label htmlFor={`${id}-ret`}>Retour estimé (optionnel)</label>
          <input id={`${id}-ret`} className="field" type="datetime-local" value={returnAt} onChange={e => setReturnAt(e.target.value)} />
          <div style={{ display: 'flex', gap: 6 }}>
            <Btn type="submit" variant="danger" size="sm" disabled={loading || !message.trim()} style={{ flex: 1 }}>
              {loading ? 'Envoi…' : 'Confirmer'}
            </Btn>
            <Btn variant="ghost" size="sm" onClick={() => { setExpanded(false); setMessage(''); setReturnAt(''); }}>Annuler</Btn>
          </div>
        </form>
      ) : (
        <>
          <div className="maint__return">Disponible à la réservation</div>
          <Btn variant="soft" size="sm" full icon="wrench" onClick={() => setExpanded(true)}>Mettre en maintenance</Btn>
        </>
      )}
    </div>
  );
}
