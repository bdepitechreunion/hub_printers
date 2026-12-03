import React from 'react';
import { PRINTERS } from '../../lib/printers.js';
import { computePrinterStatus } from '../../lib/schedule.js';
import { mergePrinterStatus } from '../../lib/telemetry.js';
import { StatePill } from '../../components/StatePill.jsx';
import { KioskPrinterCard } from './KioskPrinterCard.jsx';
import { KioskQrCode } from './KioskQrCode.jsx';
import './kiosk.css';

export function KioskView({ reservations, loading, maintenanceMap = {}, wsStatus = 'connecting', telemetryMap = {} }) {
  const [now, setNow] = React.useState(new Date());

  React.useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(id);
  }, []);

  const statuses = Object.fromEntries(
    PRINTERS.map(p => [p.id, mergePrinterStatus(computePrinterStatus(reservations, p.id), telemetryMap[p.id])])
  );
  const effective = PRINTERS.map(p => (maintenanceMap[p.id] ? 'maintenance' : statuses[p.id].state));
  const availableCount = effective.filter(s => s === 'available' || s === 'soon_unavailable').length;
  const printingCount = effective.filter(s => s === 'printing' || s === 'soon_available' || s === 'paused').length;

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');

  return (
    <div className="kiosk" data-theme="dark">
      <header className="kiosk__head">
        <div className="kiosk__brand">
          <img className="kiosk__logo" src="/icon.svg" alt="" />
          <div style={{ minWidth: 0 }}>
            <div className="kiosk__name">Tek3D</div>
            <div className="kiosk__date">
              {now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
            <div className="kiosk__meta">
              <div className="kiosk-summary">
                <StatePill state="available" label={`${availableCount} disponible${availableCount > 1 ? 's' : ''}`} />
                <StatePill state="printing" label={`${printingCount} en impression`} />
              </div>
              <WsIndicator status={wsStatus} />
            </div>
          </div>
        </div>

        <div className="kiosk__clock" aria-label={`Il est ${hh}:${mm}`}>
          {hh}<span className="kiosk__clock-sep">:</span>{mm}
        </div>

        <div className="kiosk__right">
          <KioskQrCode />
        </div>
      </header>

      <main className="kiosk__grid">
        {loading ? (
          <div className="kiosk__loading">Chargement…</div>
        ) : PRINTERS.map(p => (
          <KioskPrinterCard
            key={p.id}
            printer={p}
            status={statuses[p.id]}
            reservations={reservations}
            maintenance={maintenanceMap[p.id] || null}
            telemetry={telemetryMap[p.id] || null}
          />
        ))}
      </main>
    </div>
  );
}

const WS = {
  connected:  { label: 'Temps réel', color: 'var(--st-available-dot)' },
  error:      { label: 'Déconnecté', color: 'var(--st-error-dot)' },
  connecting: { label: 'Connexion…', color: 'var(--st-soon_unavailable-dot)' },
};

function WsIndicator({ status }) {
  const [flash, setFlash] = React.useState(false);
  const prevStatus = React.useRef(status);

  React.useEffect(() => {
    if (prevStatus.current !== 'connected' && status === 'connected') {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 800);
      return () => clearTimeout(t);
    }
    prevStatus.current = status;
  }, [status]);

  const ws = WS[status] || WS.connecting;
  return (
    <span
      className={`ws-status ws-status--${status}${flash ? ' ws-status--flash' : ''}`}
      style={{ '--ws': ws.color }}
    >
      <span className="dot" />
      {ws.label}
    </span>
  );
}
