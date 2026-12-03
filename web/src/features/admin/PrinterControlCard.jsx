import React from 'react';
import { getCameraUrl, sendPrinterCommand } from '../../api/printers.js';
import { printerColor } from '../../lib/printers.js';

export function PrinterControlCard({ printer, telemetry, dark, border, fg, sub, cardBg, onCommand }) {
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState(null);

  const state = telemetry?.state || 'offline';
  const isPrinting = state === 'printing';
  const isPaused   = state === 'paused';
  const isActive   = isPrinting || isPaused;

  const stateColor = {
    printing: 'oklch(0.5 0.18 145)',
    paused:   'oklch(0.55 0.16 55)',
    error:    'oklch(0.5 0.18 25)',
  }[state] || sub;

  const stateLabel = {
    printing: 'En impression',
    paused:   'En pause',
    idle:     'Idle',
    error:    'Erreur',
    offline:  'Hors ligne',
  }[state] || state;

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
    <div style={{ background: cardBg, border: `0.5px solid ${border}`, borderRadius: 14, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 0 }}>
      {/* Aperçu caméra */}
      {isActive && (
        <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 9', background: '#0a0a0a' }}>
          {cameraUrl ? (
            <img
              src={cameraUrl}
              alt={`Caméra ${printer.name}`}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.2)', fontSize: 11 }}>
              Caméra indisponible
            </div>
          )}
          {telemetry?.current_file && (
            <div style={{
              position: 'absolute', bottom: 6, left: 6,
              background: 'rgba(0,0,0,0.65)', borderRadius: 6,
              padding: '2px 7px', fontSize: 10, color: '#fff', fontWeight: 600,
              maxWidth: 'calc(100% - 12px)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
            }}>
              {telemetry.current_file.replace(/\.gcode\.3mf$|\.gcode$|\.3mf$/i, '')}
            </div>
          )}
        </div>
      )}
      <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 8, height: 8, borderRadius: 2, background: printerColor(printer.hue), flexShrink: 0 }} />
        <span style={{ fontWeight: 600, fontSize: 13, color: fg }}>{printer.name}</span>
      </div>
      <div style={{ fontSize: 12, color: stateColor, fontWeight: 500 }}>
        {stateLabel}{isPrinting && telemetry?.progress != null && ` - ${telemetry.progress}%`}
      </div>
      {isActive ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {isPrinting && (
            <button disabled={busy} onClick={() => send('pause')} style={{ width: '100%', padding: '7px 0', borderRadius: 8, border: `0.5px solid ${border}`, background: dark ? 'rgba(255,200,50,0.12)' : 'oklch(0.97 0.06 80)', color: 'oklch(0.5 0.16 70)', fontWeight: 600, fontSize: 12, cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.5 : 1 }}>
              ⏸ Mettre en pause
            </button>
          )}
          {isPaused && (
            <button disabled={busy} onClick={() => send('resume')} style={{ width: '100%', padding: '7px 0', borderRadius: 8, border: `0.5px solid ${border}`, background: dark ? 'rgba(50,200,100,0.12)' : 'oklch(0.97 0.06 145)', color: 'oklch(0.45 0.16 145)', fontWeight: 600, fontSize: 12, cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.5 : 1 }}>
              ▶ Reprendre
            </button>
          )}
          <button disabled={busy} onClick={() => { if (confirm(`Annuler l'impression sur ${printer.name} ?`)) send('stop'); }} style={{ width: '100%', padding: '7px 0', borderRadius: 8, border: `0.5px solid ${border}`, background: dark ? 'rgba(220,60,40,0.12)' : 'oklch(0.97 0.04 25)', color: 'oklch(0.5 0.18 25)', fontWeight: 600, fontSize: 12, cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.5 : 1 }}>
            ✕ Annuler l'impression
          </button>
        </div>
      ) : (
        <div style={{ fontSize: 11.5, color: sub }}>
          {state === 'offline' ? 'Imprimante non joignable' : 'Aucune impression en cours'}
        </div>
      )}
      {feedback && (
        <div style={{ fontSize: 11, color: feedback === 'Commande envoyée' ? 'oklch(0.5 0.16 145)' : 'oklch(0.5 0.18 25)' }}>
          {feedback}
        </div>
      )}
      </div>
    </div>
  );
}
