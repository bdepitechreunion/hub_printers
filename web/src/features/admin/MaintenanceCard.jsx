import React from 'react';
import { clearMaintenance, setMaintenance } from '../../api/maintenance.js';
import { printerColor } from '../../lib/printers.js';
import { Btn } from '../../components/Button.jsx';

export function MaintenanceCard({ printer, maintenance, me, onRefresh, dark, border, fg, sub, fieldBg, cardBg }) {
  const [expanded, setExpanded] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [returnAt, setReturnAt] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  const isActive = !!maintenance;

  const handleSet = async () => {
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

  const activeBg   = dark ? 'rgba(180,60,30,0.15)' : 'oklch(0.96 0.04 25)';
  const activeBorder = dark ? 'rgba(180,60,30,0.35)' : 'oklch(0.86 0.07 25)';
  const activeText = dark ? 'oklch(0.75 0.18 25)' : 'oklch(0.4 0.18 25)';
  const activeSub  = dark ? 'rgba(255,200,180,0.55)' : 'oklch(0.52 0.12 25)';

  return (
    <div style={{
      background: isActive ? activeBg : cardBg,
      border: `0.5px solid ${isActive ? activeBorder : border}`,
      borderRadius: 12, padding: 12,
      transition: 'background 0.2s, border-color 0.2s',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
        <span style={{ width: 8, height: 8, borderRadius: 2, background: printerColor(printer.hue), flexShrink: 0 }} />
        <span style={{ fontWeight: 600, fontSize: 13, color: isActive ? activeText : fg, flex: 1 }}>{printer.name}</span>
        {isActive && (
          <span style={{
            fontSize: 9.5, fontWeight: 600, padding: '1px 6px', borderRadius: 4,
            background: dark ? 'rgba(180,60,30,0.3)' : 'oklch(0.90 0.07 25)',
            color: activeText, letterSpacing: '0.03em',
          }}>
            MAINTENANCE
          </span>
        )}
      </div>

      {isActive ? (
        <>
          <div style={{ fontSize: 11.5, color: activeText, marginBottom: 3, lineHeight: 1.4 }}>
            {maintenance.message}
          </div>
          {maintenance.return_at && (
            <div style={{ fontSize: 10.5, color: activeSub, marginBottom: 10 }}>
              Retour : {new Date(maintenance.return_at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
          <Btn
            variant="danger" size="sm" full
            disabled={loading}
            onClick={handleClear}
          >
            {loading ? '…' : 'Lever la maintenance'}
          </Btn>
        </>
      ) : expanded ? (
        <>
          <textarea
            autoFocus
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Raison (ex: buse bouchée, calibration…)"
            rows={2}
            style={{
              width: '100%', resize: 'none', border: `0.5px solid ${border}`,
              borderRadius: 6, padding: '6px 8px', fontSize: 11.5,
              background: fieldBg, color: fg, outline: 'none',
              boxSizing: 'border-box', fontFamily: 'inherit', marginBottom: 6,
            }}
          />
          <div style={{ fontSize: 10, color: sub, marginBottom: 4 }}>Retour estimé (optionnel)</div>
          <input
            type="datetime-local"
            value={returnAt}
            onChange={e => setReturnAt(e.target.value)}
            style={{
              width: '100%', padding: '6px 8px', borderRadius: 6, border: `0.5px solid ${border}`,
              background: fieldBg, color: fg, fontSize: 11.5, outline: 'none',
              boxSizing: 'border-box', marginBottom: 10, fontFamily: 'inherit',
            }}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <Btn
              variant="danger" size="sm"
              disabled={loading || !message.trim()}
              onClick={handleSet}
              style={{ flex: 1 }}
            >
              {loading ? '…' : 'Mettre en maintenance'}
            </Btn>
            <Btn
              variant="secondary" size="sm"
              onClick={() => { setExpanded(false); setMessage(''); setReturnAt(''); }}
            >
              Annuler
            </Btn>
          </div>
        </>
      ) : (
        <Btn variant="secondary" size="sm" full icon="wrench" onClick={() => setExpanded(true)}>
          Mettre en maintenance
        </Btn>
      )}
    </div>
  );
}
