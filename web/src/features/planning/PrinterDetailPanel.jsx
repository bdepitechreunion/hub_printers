import { printerById, printerColor } from '../../lib/printers.js';
import { computePrinterStatus } from '../../lib/schedule.js';
import { fmtDuration, fmtRelativeFuture, fmtTime } from '../../lib/time.js';
import { theme } from '../../lib/theme.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { StatePill } from '../../components/StatePill.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';

export function PrinterDetailPanel({ open, printerId, onClose, reservations, me, onReserve, onCancel, dark, telemetry = null, maintenance = null, onClaimRunningPrint = null }) {
  if (!open || !printerId) return null;

  const printer = printerById(printerId);
  const resStatus = computePrinterStatus(reservations, printerId);

  const tel = telemetry;
  const telAgeMs = tel?.updated_at ? Date.now() - new Date(tel.updated_at).getTime() : null;
  const telIsFresh = telAgeMs == null || telAgeMs < 120_000;
  const status = (() => {
    if (!tel || !telIsFresh) return resStatus;
    if (tel.state === 'printing') return { ...resStatus, state: 'printing', progress: Math.min(1, (tel.progress || 0) / 100), etaMin: tel.remaining_min ?? resStatus.etaMin, fromTelemetry: true };
    if (tel.state === 'paused')  return { state: 'paused',  fromTelemetry: true };
    if (tel.state === 'error')   return { state: 'error',   fromTelemetry: true };
    if (tel.state === 'offline') return { state: 'offline', fromTelemetry: true };
    return resStatus;
  })();

  const effectiveState = maintenance ? 'maintenance' : status.state;
  const isPrinting = effectiveState === 'printing' || effectiveState === 'soon_available';
  const isPaused   = effectiveState === 'paused';
  const isError    = effectiveState === 'error';
  const isOffline  = effectiveState === 'offline';
  const isMaint    = effectiveState === 'maintenance';

  const items = reservations
    .filter(r => r.printerId === printerId && r.startMin + r.durationMin > -60 * 24)
    .sort((a, b) => a.startMin - b.startMin);

  const upcoming = items.filter(r => r.startMin + r.durationMin > 0);
  const recent = items.filter(r => r.startMin + r.durationMin <= 0).reverse().slice(0, 5);
  const currentJob = upcoming.find(r => r.startMin <= 0);
  const currentJobIsUnassigned = !!currentJob && !currentJob.login;

  const dialogBg = dark ? '#1c1c1e' : '#ffffff';
  const overlayBg = dark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.35)';
  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const border = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
  const fieldBg = dark ? 'rgba(255,255,255,0.04)' : '#f5f5f7';
  const chipBg = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
  const chipBorder = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 90,
        background: overlayBg, backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)',
        display: 'flex', justifyContent: 'flex-end',
        animation: 'qp-overlay-fade 0.2s ease',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(520px, 100%)', height: '100vh', overflow: 'auto',
          background: dialogBg, color: fg,
          borderLeft: `0.5px solid ${border}`,
          boxShadow: '-30px 0 80px rgba(0,0,0,0.15)',
          animation: 'qp-modal-in 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2)',
        }}
      >
        {/* Hero */}
        <div style={{
          padding: '24px 24px 20px',
          background: `linear-gradient(135deg, color-mix(in oklch, ${printerColor(printer.hue)} 14%, ${dialogBg}), ${dialogBg})`,
          borderBottom: `0.5px solid ${border}`,
          position: 'relative',
        }}>
          <button
            onClick={onClose}
            style={{
              position: 'absolute', top: 16, right: 16,
              width: 28, height: 28, borderRadius: 8, border: 'none',
              background: dark ? 'rgba(0,0,0,0.3)' : 'rgba(255,255,255,0.6)', color: fg, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              backdropFilter: 'blur(8px)',
            }}
          >
            <Icon name="close" size={14} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
            <div style={{
              width: 44, height: 44, borderRadius: 10,
              background: printerColor(printer.hue),
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Icon name="printer" size={22} color="#fff" />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 600, letterSpacing: '-0.02em' }}>{printer.name}</h2>
              <div style={{ fontSize: 12.5, color: sub }}>{printer.model}</div>
            </div>
          </div>

          <StatePill state={effectiveState} />

          {/* Progress circle when printing */}
          {(isPrinting || isPaused) && status.progress != null && (
            <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ position: 'relative', width: 58, height: 58, flexShrink: 0 }}>
                <svg viewBox="0 0 58 58" width="58" height="58" style={{ transform: 'rotate(-90deg)' }}>
                  <circle cx="29" cy="29" r="23" fill="none" stroke={dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} strokeWidth="6" />
                  <circle
                    cx="29" cy="29" r="23" fill="none"
                    stroke={isPaused ? 'hsl(210,55%,55%)' : printerColor(printer.hue)} strokeWidth="6" strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 23 * Math.max(0, Math.min(1, status.progress || 0))} ${2 * Math.PI * 23}`}
                  />
                </svg>
                <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 700, color: fg, fontVariantNumeric: 'tabular-nums' }}>
                  {Math.round((status.progress || 0) * 100)}%
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                <div style={{ fontSize: 12, color: sub }}>Fin {fmtRelativeFuture(status.etaMin)}</div>
                {isPaused && <div style={{ fontSize: 12, color: sub }}>En pause</div>}
              </div>
            </div>
          )}

          {/* File en cours */}
          {tel?.current_file && (isPrinting || isPaused) && (
            <div style={{ marginTop: 10, fontSize: 11.5, color: sub, display: 'flex', alignItems: 'center', gap: 5, overflow: 'hidden' }}>
              <Icon name="printer" size={11} />
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{tel.current_file}</span>
            </div>
          )}
        </div>

        {/* Maintenance banner */}
        {isMaint && (
          <div style={{
            margin: '0', padding: '14px 24px',
            background: dark ? 'rgba(180,60,30,0.12)' : 'oklch(0.97 0.03 25)',
            borderBottom: `0.5px solid ${dark ? 'rgba(180,60,30,0.25)' : 'oklch(0.90 0.05 25)'}`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: dark ? 'oklch(0.72 0.18 25)' : 'oklch(0.42 0.18 25)', marginBottom: 4 }}>
              <Icon name="wrench" size={14} />
              En maintenance
            </div>
            <div style={{ fontSize: 12.5, color: dark ? 'oklch(0.62 0.14 25)' : 'oklch(0.48 0.14 25)', lineHeight: 1.5 }}>
              {maintenance.message}
            </div>
            {maintenance.return_at && (
              <div style={{ fontSize: 11, color: sub, marginTop: 4 }}>
                Retour estimé {new Date(maintenance.return_at).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
          </div>
        )}

        {/* Error banner */}
        {isError && (
          <div style={{
            margin: '0', padding: '14px 24px',
            background: dark ? 'rgba(200,40,30,0.12)' : 'oklch(0.97 0.03 25)',
            borderBottom: `0.5px solid ${dark ? 'rgba(200,40,30,0.25)' : 'oklch(0.90 0.05 25)'}`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 13, fontWeight: 600, color: dark ? 'oklch(0.7 0.2 25)' : 'oklch(0.42 0.2 25)', marginBottom: 2 }}>
              <Icon name="wrench" size={14} />
              Erreur détectée
            </div>
            {tel?.error_code && <div style={{ fontSize: 12, color: sub }}>Code d'erreur : {tel.error_code}</div>}
            {tel?.current_stage != null && <div style={{ fontSize: 11.5, color: sub, marginTop: 2 }}>Étape : {tel.current_stage}</div>}
          </div>
        )}

        {/* Offline banner */}
        {isOffline && (
          <div style={{
            margin: '0', padding: '10px 24px',
            background: dark ? 'rgba(255,255,255,0.03)' : '#f5f5f5',
            borderBottom: `0.5px solid ${border}`,
          }}>
            <div style={{ fontSize: 12.5, color: sub }}>Imprimante hors ligne ou non joignable.</div>
          </div>
        )}

        {/* Telemetry section */}
        {tel && (
          <div style={{ padding: '16px 24px', borderBottom: `0.5px solid ${border}` }}>
            <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: sub, marginBottom: 12 }}>
              Télémétrie en direct
            </div>
            {!telIsFresh && (
              <div style={{ fontSize: 11.5, color: dark ? 'oklch(0.74 0.14 70)' : 'oklch(0.54 0.12 65)', marginBottom: 10 }}>
                Donnée ancienne, mise à jour {tel.updated_at ? new Date(tel.updated_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'inconnue'}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {tel.nozzle_temp != null && (
                <TelStat label="Buse" value={`${tel.nozzle_temp}°C`} icon="thermometer" accent={tel.nozzle_temp > 180 ? 'oklch(0.58 0.18 25)' : undefined} dark={dark} fg={fg} sub={sub} bg={chipBg} border={chipBorder} />
              )}
              {tel.bed_temp != null && (
                <TelStat label="Plateau" value={`${tel.bed_temp}°C`} icon="flame" accent={tel.bed_temp > 40 ? 'oklch(0.55 0.16 50)' : undefined} dark={dark} fg={fg} sub={sub} bg={chipBg} border={chipBorder} />
              )}
              {tel.chamber_temp != null && (
                <TelStat label="Chambre" value={`${tel.chamber_temp}°C`} icon="thermometer" dark={dark} fg={fg} sub={sub} bg={chipBg} border={chipBorder} />
              )}
              {tel.layer_current != null && tel.layer_total != null && (
                <TelStat label="Couche" value={`${tel.layer_current} / ${tel.layer_total}`} icon="sparkle" dark={dark} fg={fg} sub={sub} bg={chipBg} border={chipBorder} />
              )}
              {tel.remaining_min != null && (isPrinting || isPaused) && (
                <TelStat label="Restant" value={fmtDuration(tel.remaining_min)} icon="clock" dark={dark} fg={fg} sub={sub} bg={chipBg} border={chipBorder} />
              )}
              {tel.current_file && (isPrinting || isPaused) && (
                <TelStat label="Fichier" value={tel.current_file.replace(/\.gcode$/i, '')} icon="sparkle" dark={dark} fg={fg} sub={sub} bg={chipBg} border={chipBorder} />
              )}
            </div>
            {tel.updated_at && telIsFresh && (
              <div style={{ fontSize: 10.5, color: sub, marginTop: 10, opacity: 0.7 }}>
                Mis à jour {new Date(tel.updated_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </div>
            )}
          </div>
        )}

        {/* Stats */}
        <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
            <Stat icon="clock"   label="Réservations" value={upcoming.filter(r => r.startMin > 0).length} sub={sub} fg={fg} bg={fieldBg} border={border} />
          </div>

          {currentJob && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: sub, marginBottom: 10 }}>
                Impression en cours
              </div>
              <div style={{
                padding: 14, borderRadius: 12,
                border: `0.5px solid ${printerColor(printer.hue)}`,
                background: `color-mix(in oklch, ${printerColor(printer.hue)} 8%, ${dialogBg})`,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar first={currentJob.firstName || 'Impression'} last={currentJob.lastName || 'non assignée'} hue={printer.hue} size={28} />
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{currentJob.firstName} {currentJob.lastName}</div>
                    <div style={{ fontSize: 11.5, color: sub }}>{currentJob.project}</div>
                  </div>
                </div>

                {currentJobIsUnassigned && me && (isPrinting || isPaused) && !isMaint && !isError && !isOffline && onClaimRunningPrint && (
                  <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                    <div style={{ fontSize: 11.5, color: sub }}>
                      Impression lancée depuis Bambu Lab, non affectée.
                    </div>
                    <Btn
                      variant="primary"
                      size="sm"
                      onClick={() => onClaimRunningPrint(printerId)}
                    >
                      M'affecter
                    </Btn>
                  </div>
                )}
              </div>
            </div>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: sub }}>
                File d'attente · {upcoming.filter(r => r.startMin > 0).length}
              </span>
              <Btn variant="primary" size="sm" icon="plus" onClick={() => onReserve(printerId)}>Réserver</Btn>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {upcoming.filter(r => r.startMin > 0).length === 0 ? (
                <EmptyState icon="clock" text="Aucun créneau réservé après l'impression actuelle" sub={sub} dark={dark} />
              ) : (
                upcoming.filter(r => r.startMin > 0).map((r, i) => (
                  <QueueItem key={r.id} r={r} index={i + 1} me={me} dark={dark} hue={printer.hue} onCancel={onCancel} />
                ))
              )}
            </div>
          </div>

          {recent.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: sub, marginBottom: 10 }}>
                Historique récent
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {recent.map(r => (
                  <QueueItem key={r.id} r={r} me={me} dark={dark} hue={printer.hue} historic />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function TelStat({ label, value, icon, accent, dark, fg, sub, bg, border }) {
  return (
    <div style={{
      padding: '10px 12px', borderRadius: 10,
      border: `0.5px solid ${accent ? `${accent}55` : border}`,
      background: accent ? (dark ? `${accent}18` : `${accent}12`) : bg,
      display: 'flex', flexDirection: 'column', gap: 3,
    }}>
      <div style={{ fontSize: 10, color: sub, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 3 }}>
        <Icon name={icon} size={10} />
        {label}
      </div>
      <div style={{ fontSize: 16, fontWeight: 700, color: accent || fg, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em' }}>
        {value}
      </div>
    </div>
  );
}

function Stat({ icon, label, value, sub, fg, bg, border }) {
  return (
    <div style={{
      padding: 12, borderRadius: 10,
      border: `0.5px solid ${border}`, background: bg,
      display: 'flex', flexDirection: 'column', gap: 4,
    }}>
      <div style={{ fontSize: 10.5, color: sub, display: 'flex', alignItems: 'center', gap: 4, textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
        <Icon name={icon} size={11} />
        {label}
      </div>
      <div style={{ fontSize: 17, fontWeight: 600, color: fg, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.01em' }}>
        {value}
      </div>
    </div>
  );
}

function QueueItem({ r, index, me, dark, hue, historic, onCancel }) {
  const sub = theme(dark).sub;
  const cardBg = dark ? 'rgba(255,255,255,0.03)' : '#fafafa';
  const border = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const isMine = r.login === me.login;

  return (
    <div style={{
      padding: 12, borderRadius: 10,
      border: `0.5px solid ${isMine ? printerColor(hue) : border}`,
      background: isMine ? `color-mix(in oklch, ${printerColor(hue)} 6%, ${cardBg})` : cardBg,
      display: 'flex', alignItems: 'center', gap: 10,
      opacity: historic ? 0.55 : 1,
    }}>
      {index !== undefined && (
        <div style={{
          width: 22, height: 22, borderRadius: '50%',
          background: dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 11, fontWeight: 600, color: sub, fontVariantNumeric: 'tabular-nums',
          flexShrink: 0,
        }}>{index}</div>
      )}
      <Avatar first={r.firstName} last={r.lastName} hue={hue} size={28} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 500, fontSize: 13, display: 'flex', alignItems: 'center', gap: 6 }}>
          {r.firstName} {r.lastName}
          {isMine && <span style={{ fontSize: 10, fontWeight: 600, color: printerColor(hue, 0.5, 0.16), letterSpacing: '0.04em', textTransform: 'uppercase' }}>· toi</span>}
        </div>
        <div style={{ fontSize: 11.5, color: sub, fontVariantNumeric: 'tabular-nums' }}>
          {fmtTime(r.startMin)}–{fmtTime(r.startMin + r.durationMin)} · {fmtDuration(r.durationMin)} · {r.project}
        </div>
      </div>
      {isMine && !historic && onCancel && (
        <button
          onClick={() => onCancel(r.id)}
          style={{
            width: 26, height: 26, borderRadius: 7, border: 'none',
            background: 'transparent', color: sub, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
          title="Annuler"
          onMouseEnter={e => { e.currentTarget.style.background = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'; e.currentTarget.style.color = 'oklch(0.55 0.18 25)'; }}
          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = sub; }}
        >
          <Icon name="trash" size={13} />
        </button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
