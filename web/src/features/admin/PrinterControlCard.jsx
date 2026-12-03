import React from 'react';
import { getCameraUrl, sendPrinterCommand } from '../../api/printers.js';
import { Btn } from '../../components/Button.jsx';
import { StatePill } from '../../components/StatePill.jsx';

const STATE_TO_PILL = { printing: 'printing', paused: 'paused', idle: 'available', error: 'error', offline: 'offline' };
const STATE_LABEL = { idle: 'Inactive' };

export function PrinterControlCard({ printer, telemetry, onCommand }) {
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState(null);

  const state = telemetry?.state || 'offline';
  const isPrinting = state === 'printing';
  const isPaused   = state === 'paused';
  const isActive   = isPrinting || isPaused;

  const send = async (cmd) => {
    setBusy(true);
    setFeedback(null);
    const ok = await sendPrinterCommand(printer.id, cmd);
    if (ok && onCommand) onCommand(printer.id, cmd);
    setFeedback(ok ? 'Commande envoyée' : 'Erreur');
    setBusy(false);
    setTimeout(() => setFeedback(null), 3000);
  };

  const cameraUrl = getCameraUrl(printer.id, telemetry?.camera_version);

  return (
    <div className="card ctrl" style={{ '--hue': printer.hue }}>
      {isActive && (
        <div className="ctrl__cam">
          {cameraUrl
            ? <img src={cameraUrl} alt={`Caméra ${printer.name}`} />
            : <div className="ctrl__cam-empty">Caméra indisponible</div>}
          {telemetry?.current_file && (
            <span className="ctrl__file">{telemetry.current_file.replace(/\.gcode\.3mf$|\.gcode$|\.3mf$/i, '')}</span>
          )}
        </div>
      )}
      <div className="ctrl__body">
        <div className="ctrl__name"><span className="printer-swatch" />{printer.name}</div>
        <div>
          <StatePill
            state={STATE_TO_PILL[state] || 'offline'}
            compact
            label={isPrinting && telemetry?.progress != null ? `En impression · ${telemetry.progress}%` : STATE_LABEL[state]}
          />
        </div>
        {isActive ? (
          <div className="ctrl__actions">
            {isPrinting && <Btn variant="warning" size="sm" full icon="pause" disabled={busy} onClick={() => send('pause')}>Mettre en pause</Btn>}
            {isPaused && <Btn variant="success" size="sm" full icon="play" disabled={busy} onClick={() => send('resume')}>Reprendre</Btn>}
            <Btn
              variant="danger" size="sm" full icon="stop" disabled={busy}
              onClick={() => { if (confirm(`Annuler l'impression sur ${printer.name} ?`)) send('stop'); }}
            >
              Annuler l'impression
            </Btn>
          </div>
        ) : (
          <div className="ctrl__idle">{state === 'offline' ? 'Imprimante non joignable' : 'Aucune impression en cours'}</div>
        )}
        {feedback && (
          <div className={`ctrl__feedback ${feedback === 'Commande envoyée' ? 'ctrl__feedback--ok' : 'ctrl__feedback--ko'}`} role="status">{feedback}</div>
        )}
      </div>
    </div>
  );
}
