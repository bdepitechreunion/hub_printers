import React from 'react';
import { getThumbnailUrl } from '../../api/printers.js';
import { printerById } from '../../lib/printers.js';
import { normalizeRemainingMinutes } from '../../lib/telemetry.js';
import { fmtDuration, fmtTime } from '../../lib/time.js';
import { Btn } from '../../components/Button.jsx';
import { Overlay } from '../../components/Overlay.jsx';
import './planning.css';

const cleanFileName = (name) => (name || '').replace(/\.gcode\.3mf$|\.gcode$|\.3mf$/i, '') || 'Impression en cours';

/**
 * Impression lancée sans réservation (Bambu Studio, carte SD…) : on la rattache
 * à son compte, ou au BDE pour l'admin. `slot` est le créneau synthétique
 * actuel (null s'il a disparu : affectée entre-temps ou terminée).
 */
export function ClaimPrintModal({ printerId, slot, telemetry, me, onClose, onClaim }) {
  const [busy, setBusy] = React.useState(false);
  if (!printerId) return null;

  const printer = printerById(printerId);
  const thumb = getThumbnailUrl(printerId, telemetry?.thumbnail_version);
  const remaining = telemetry ? Math.ceil(normalizeRemainingMinutes(telemetry)) : null;
  const progress = telemetry?.progress;

  const claim = async (asBde) => {
    setBusy(true);
    await onClaim(printerId, asBde);
    setBusy(false);
    onClose();
  };

  return (
    <Overlay
      onClose={onClose}
      width={440}
      title="Impression non assignée"
      subtitle={printer.name}
      icon="printer"
      footer={slot ? (
        <>
          <Btn variant="ghost" onClick={onClose} disabled={busy}>Annuler</Btn>
          <span style={{ display: 'flex', gap: 8 }}>
            {me?.isAdmin && <Btn variant="secondary" onClick={() => claim(true)} disabled={busy}>Au BDE</Btn>}
            <Btn variant="primary" icon="check" onClick={() => claim(false)} disabled={busy}>C'est la mienne</Btn>
          </span>
        </>
      ) : (
        <Btn variant="primary" onClick={onClose}>Fermer</Btn>
      )}
    >
      {slot ? (
        <div className="claim">
          <div className="claim__job" style={{ '--hue': printer.hue }}>
            {thumb
              ? <img className="claim__thumb" src={thumb} alt="" />
              : <span className="claim__thumb claim__thumb--empty" aria-hidden="true" />}
            <div style={{ minWidth: 0 }}>
              <div className="claim__file truncate">{cleanFileName(telemetry?.current_file || slot.project)}</div>
              <div className="claim__meta">
                {progress != null && <span>{progress}%</span>}
                {remaining != null && <span>reste {fmtDuration(remaining)}</span>}
                <span>fin vers {fmtTime(slot.startMin + slot.durationMin)}</span>
              </div>
            </div>
          </div>
          <p className="claim__text">
            Cette impression a été lancée sans réservation. Si c'est la tienne, affecte-la
            à ton compte : le créneau sera réservé à ton nom jusqu'à la fin de l'impression.
          </p>
        </div>
      ) : (
        <p className="claim__text">Cette impression vient d'être affectée ou est terminée.</p>
      )}
    </Overlay>
  );
}
