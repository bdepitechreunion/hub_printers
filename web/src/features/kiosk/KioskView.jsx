import React from 'react';
import { PRINTERS } from '../../lib/printers.js';
import { computePrinterStatus } from '../../lib/schedule.js';
import { mergePrinterStatus } from '../../lib/telemetry.js';
import { KioskPrinterCard } from './KioskPrinterCard.jsx';
import { KioskQrCode } from './KioskQrCode.jsx';

export function KioskView({ reservations, loading, maintenanceMap = {}, wsStatus = 'connecting', telemetryMap = {} }) {
  const [now, setNow] = React.useState(new Date());

  React.useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(id);
  }, []);

  const printerStatus = Object.fromEntries(
    PRINTERS.map(p => [p.id, computePrinterStatus(reservations, p.id)])
  );

  return (
    <div style={{
      height: '100vh', background: '#090909', color: '#f5f5f7', overflow: 'hidden',
      fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* Header */}
      <header style={{
        padding: '10px 28px', flexShrink: 0,
        background: '#0f0f0f', borderBottom: '0.5px solid rgba(255,255,255,0.06)',
        display: 'flex', alignItems: 'center',
      }}>
        {/* Logo, date et statut temps réel - gauche */}
        <div style={{ flex: '1 1 0', display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
          <img src="/icon.svg" alt="" width={44} height={44} style={{ borderRadius: 11 }} />
          <div>
            <div style={{ fontSize: 15, fontWeight: 600 }}>Tek3D</div>
            <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', textTransform: 'capitalize', margin: '3px 0 6px' }}>
              {now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
            </div>
            <WsIndicator status={wsStatus} />
          </div>
        </div>

        {/* Heure - centre */}
        <div style={{ flex: '0 0 auto', display: 'flex', justifyContent: 'center' }}>
          <div style={{ fontSize: 52, fontWeight: 700, letterSpacing: '0.04em', fontVariantNumeric: 'tabular-nums', lineHeight: 1 }}>
            {now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          </div>
        </div>

        {/* QR code vers le site - droite */}
        <div style={{ flex: '1 1 0', display: 'flex', justifyContent: 'flex-end' }}>
          <KioskQrCode />
        </div>
      </header>

      {/* Cards */}
      <div style={{ flex: 1, padding: '14px 18px 14px', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, minHeight: 0 }}>
        {loading ? (
          <div style={{ gridColumn: '1/-1', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.2)', fontSize: 16 }}>
            Chargement…
          </div>
        ) : PRINTERS.map(p => (
          <KioskPrinterCard key={p.id} printer={p}
            status={mergePrinterStatus(printerStatus[p.id], telemetryMap[p.id])}
            reservations={reservations}
            maintenance={maintenanceMap[p.id] || null}
            telemetry={telemetryMap[p.id] || null}
          />
        ))}
      </div>
    </div>
  );
}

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

  const dot =
    status === 'connected'   ? '#44c76a' :
    status === 'error'       ? '#e05a3a' :
    '#d4a030';

  const label =
    status === 'connected'   ? 'Connecté' :
    status === 'error'       ? 'Déconnecté' :
    'Connexion…';

  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 8,
      padding: '4px 10px', borderRadius: 8,
      background: flash ? `${dot}22` : 'rgba(255,255,255,0.04)',
      border: `0.5px solid ${flash ? dot : 'rgba(255,255,255,0.08)'}`,
      transition: 'background 0.3s, border-color 0.3s',
    }}>
      <span style={{
        width: 8, height: 8, borderRadius: '50%',
        background: dot,
        boxShadow: status === 'connected' ? `0 0 6px ${dot}` : 'none',
        animation: status === 'connecting' ? 'kiosk-pulse 1.4s ease-in-out infinite' : 'none',
        flexShrink: 0,
      }} />
      <span style={{ fontSize: 11.5, fontWeight: 500, color: 'rgba(255,255,255,0.55)', whiteSpace: 'nowrap' }}>
        {label}
      </span>
    </div>
  );
}
