import React from 'react';
import { deleteReservation } from '../../api/reservations.js';
import { PRINTERS } from '../../lib/printers.js';
import { fmtDuration, fmtTime } from '../../lib/time.js';
import { theme } from '../../lib/theme.js';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { MaintenanceCard } from './MaintenanceCard.jsx';
import { PrinterControlCard } from './PrinterControlCard.jsx';

export function AdminPanel({ dark, reservations, onReservationDeleted, onDeleteAllReservations, me, maintenanceMap = {}, telemetryMap = {}, onMaintenanceChange, onPrinterCommand }) {
  const [loading, setLoading] = React.useState(false);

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

  const bg = dark ? '#0a0a0a' : '#fafafa';
  const cardBg = dark ? '#1c1c1e' : '#ffffff';
  const border = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const fieldBg = dark ? 'rgba(255,255,255,0.04)' : '#f5f5f7';

  return (
    <div style={{
      minHeight: '100vh', background: bg, color: fg,
      fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, sans-serif',
      letterSpacing: '-0.005em',
    }}>
      {/* Header */}
      <header style={{
        position: 'sticky', top: 0, zIndex: 50,
        background: dark ? 'rgba(10,10,10,0.75)' : 'rgba(250,250,250,0.78)',
        backdropFilter: 'blur(24px)',
        borderBottom: `0.5px solid ${border}`,
        padding: '16px 24px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 28, height: 28, borderRadius: 7, background: '#1d1d1f', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="settings" size={15} color="#fff" />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 14 }}>Admin Panel</div>
            <div style={{ fontSize: 10.5, color: sub }}>Gestion imprimantes</div>
          </div>
        </div>
        <div style={{ flex: 1 }} />
        <button
          onClick={() => window.open(window.location.origin + '?kiosk=1', '_blank')}
          style={{
            display: 'flex', alignItems: 'center', gap: 7,
            padding: '0 14px', height: 34, borderRadius: 9,
            border: `0.5px solid ${border}`,
            background: dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)',
            color: fg, fontSize: 12.5, fontWeight: 500,
            cursor: 'pointer', letterSpacing: '0.005em',
          }}
        >
          <Icon name="grid" size={13} />
          Ouvrir le mode kiosque
        </button>
      </header>

      {/* Content */}
      <main style={{ padding: '24px' }}>
        <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>

          {/* Printer Control Section */}
          <div style={{ gridColumn: '1/-1' }}>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Contrôle des impressions</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
              {PRINTERS.map(printer => (
                <PrinterControlCard
                  key={printer.id}
                  printer={printer}
                  telemetry={telemetryMap[printer.id] || null}
                  dark={dark}
                  border={border}
                  fg={fg}
                  sub={sub}
                  cardBg={cardBg}
                  onCommand={onPrinterCommand}
                />
              ))}
            </div>
          </div>

          {/* Maintenance Section */}
          <div style={{ gridColumn: '1/-1' }}>
            <h2 style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>Mise en maintenance</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12 }}>
              {PRINTERS.map(printer => (
                <MaintenanceCard
                  key={printer.id}
                  printer={printer}
                  maintenance={maintenanceMap[printer.id] || null}
                  me={me}
                  onRefresh={onMaintenanceChange}
                  dark={dark}
                  border={border}
                  fg={fg}
                  sub={sub}
                  fieldBg={fieldBg}
                  cardBg={cardBg}
                />
              ))}
            </div>
          </div>

          {/* Reservations Section */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 16 }}>
              <h2 style={{ fontSize: 18, fontWeight: 600, margin: 0 }}>Réservations</h2>
              <Btn
                variant="danger"
                size="sm"
                icon="trash"
                onClick={handleDeleteAllReservations}
                disabled={loading || reservations.length === 0}
              >
                Tout supprimer
              </Btn>
            </div>
            <div style={{
              background: cardBg, border: `0.5px solid ${border}`,
              borderRadius: 14, overflow: 'hidden', maxHeight: '70vh', overflowY: 'auto',
            }}>
              {reservations.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', color: sub }}>
                  Aucune réservation
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {reservations
                    .filter(r => r.startMin + r.durationMin > 0)
                    .sort((a, b) => a.startMin - b.startMin)
                    .map(r => (
                      <div key={r.id} style={{
                        padding: '12px 16px', borderBottom: `0.5px solid ${border}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                      }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 500, fontSize: 12 }}>
                            {r.firstName} {r.lastName}
                          </div>
                          <div style={{ fontSize: 11, color: sub, marginTop: 2, fontVariantNumeric: 'tabular-nums' }}>
                            {fmtTime(r.startMin)}–{fmtTime(r.startMin + r.durationMin)} ({fmtDuration(r.durationMin)})
                          </div>
                          <div style={{ fontSize: 10.5, color: sub, marginTop: 1 }}>
                            {PRINTERS.find(p => p.id === r.printerId)?.name} · {r.project}
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteReservation(r.id)}
                          style={{
                            padding: '6px 10px', borderRadius: 6, border: 'none',
                            background: 'oklch(0.55 0.18 25)', color: '#fff',
                            cursor: 'pointer', fontSize: 11, fontWeight: 600,
                          }}
                        >
                          Supprimer
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
