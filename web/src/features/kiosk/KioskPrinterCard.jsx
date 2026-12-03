import React from 'react';
import { safeFilamentColor, swatchBorder } from '../../lib/colors.js';
import { NOW_FIXED, fmtRelativeFuture, fmtTime, fmtTimeRound } from '../../lib/time.js';
import { Icon } from '../../components/Icon.jsx';

const kioskChipStyle = {
  fontSize: 10, fontVariantNumeric: 'tabular-nums', fontWeight: 600,
  padding: '2px 6px', borderRadius: 5,
  background: 'rgba(255,255,255,0.08)',
  color: 'rgba(255,255,255,0.55)',
  border: '0.5px solid rgba(255,255,255,0.1)',
  display: 'inline-flex', alignItems: 'center',
};

function RingProgress({ progress, hue, size = 72, strokeWidth = 8, label, textColor = '#f5f5f7', color }) {
  const r = (size - strokeWidth) / 2;
  const circ = 2 * Math.PI * r;
  const safeProgress = Math.min(1, Math.max(0, progress || 0));
  const strokeColor = color ?? `hsl(${hue}, 62%, 62%)`;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth={strokeWidth} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none"
        stroke={strokeColor} strokeWidth={strokeWidth} strokeLinecap="round"
        strokeDasharray={`${circ * safeProgress} ${circ}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dasharray 2s ease' }}
      />
      <text
        x="50%" y="50%"
        textAnchor="middle" dominantBaseline="middle"
        fill={textColor}
        fontSize={Math.max(10, Math.round(size * 0.2))}
        fontWeight="700"
        fontFamily="-apple-system, BlinkMacSystemFont, 'SF Pro Text', system-ui, sans-serif"
      >
        {label ?? `${Math.round(safeProgress * 100)}%`}
      </text>
    </svg>
  );
}

export function KioskPrinterCard({ printer, status, reservations, maintenance, telemetry }) {
  const amsData = React.useMemo(() => {
    if (!telemetry?.ams_colors) return null;
    try {
      const parsed = JSON.parse(telemetry.ams_colors);
      if (Array.isArray(parsed)) return { colors: parsed, active: null };
      if (parsed && Array.isArray(parsed.colors)) return { colors: parsed.colors, active: parsed.active ?? null };
    } catch { /* fall through */ }
    return null;
  }, [telemetry?.ams_colors]);

  const printerFilaments = React.useMemo(() => {
    if (!amsData) return [];
    return amsData.colors.map((hex, i) => ({ id: `ams-${i}`, hex_color: hex }));
  }, [amsData]);

  // Couleur du filament actif - brute puis corrigée pour fond sombre
  const activeFilamentColor = React.useMemo(() => {
    if (!amsData) return null;
    const { colors, active } = amsData;
    if (!colors.length) return null;
    const idx = (active != null && active >= 0 && active < colors.length) ? active : 0;
    return safeFilamentColor(colors[idx]);
  }, [amsData]);

  const elapsedMin = (Date.now() - NOW_FIXED.getTime()) / 60_000;
  const WINDOW_H = 10;
  const windowMin = WINDOW_H * 60;
  const PIXELS_PER_HOUR = 64; // fixed px height per hour for kiosk displays
  const TOTAL_HEIGHT_PX = WINDOW_H * PIXELS_PER_HOUR;

  const windowItems = reservations
    .filter(r => r.printerId === printer.id)
    .filter(r => r.startMin + r.durationMin > elapsedMin && r.startMin < elapsedMin + windowMin)
    .sort((a, b) => a.startMin - b.startMin);

  const currentJob = windowItems.find(r => r.startMin <= elapsedMin);

  // Heure‑marks alignées sur l'horloge murale
  const nowMs = NOW_FIXED.getTime() + elapsedMin * 60_000;
  const hourMarkers = [];
  const firstHourMs = Math.ceil(nowMs / 3_600_000) * 3_600_000;
  for (let ms = firstHourMs; ms < nowMs + windowMin * 60_000; ms += 3_600_000) {
    const pct = ((ms - NOW_FIXED.getTime()) / 60_000 - elapsedMin) / windowMin * 100;
    hourMarkers.push({ pct, label: `${String(new Date(ms).getHours()).padStart(2, '0')}:00` });
  }

  const effectiveState = maintenance ? 'maintenance' : status.state;
  const isPrinting  = effectiveState === 'printing' || effectiveState === 'soon_available';
  const isPaused    = effectiveState === 'paused';
  const isReserved  = effectiveState === 'reserved';
  const isAvailable = effectiveState === 'available';
  const isSoon      = effectiveState === 'soon_unavailable';
  const isMaint     = effectiveState === 'maintenance';
  const isError     = effectiveState === 'error';
  const isOffline   = effectiveState === 'offline';

  const ph = (h, l = 48, s = 55) => `hsl(${h}, ${s}%, ${l}%)`;
  const printingAccent = (isPrinting || isPaused) && activeFilamentColor ? activeFilamentColor : ph(printer.hue);
  const accent = isMaint              ? 'hsl(15, 65%, 44%)'
    : isError                         ? 'hsl(0, 65%, 48%)'
    : isOffline                       ? '#555'
    : isPaused                        ? (activeFilamentColor ?? 'hsl(210, 55%, 48%)')
    : isAvailable || isSoon           ? 'hsl(145, 52%, 46%)'
    : isPrinting                      ? printingAccent
    : ph(printer.hue);

  const border = 'rgba(255,255,255,0.06)';
  const sub    = 'rgba(255,255,255,0.4)';

  return (
    <div style={{
      background: '#131313', borderRadius: 14, overflow: 'hidden',
      border: `0.5px solid ${border}`, borderTop: `3px solid ${accent}`,
      display: 'flex', flexDirection: 'column', minHeight: 0,
    }}>
      {/* Nom */}
      <div style={{ padding: '10px 14px 8px', borderBottom: `0.5px solid ${border}`, flexShrink: 0 }}>
        <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: '0.01em' }}>{printer.name}</span>
        <div style={{ fontSize: 10.5, color: sub, marginTop: 1 }}>{printer.model}</div>
      </div>

      {/* Statut courant */}
      <div style={{ padding: '10px 14px', borderBottom: `0.5px solid ${border}`, flexShrink: 0 }}>
        {isMaint ? (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
            <Icon name="wrench" size={16} color="hsl(15, 68%, 58%)" stroke={1.8} style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'hsl(15, 68%, 62%)' }}>En maintenance</div>
              <div style={{ fontSize: 11, color: 'hsl(15, 48%, 54%)', lineHeight: 1.4, marginTop: 2 }}>{maintenance.message}</div>
              {maintenance.return_at && (
                <div style={{ fontSize: 10, color: sub, marginTop: 3 }}>
                  Retour {new Date(maintenance.return_at).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
                </div>
              )}
            </div>
          </div>
        ) : isError ? (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
            <Icon name="wrench" size={16} color="hsl(0, 68%, 58%)" stroke={1.8} style={{ marginTop: 2, flexShrink: 0 }} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'hsl(0, 68%, 62%)' }}>Erreur imprimante</div>
              {telemetry?.error_code && (
                <div style={{ fontSize: 11, color: 'hsl(0, 48%, 54%)', marginTop: 2 }}>Code {telemetry.error_code}</div>
              )}
              {telemetry?.current_stage != null && (
                <div style={{ fontSize: 10, color: sub, marginTop: 2 }}>Étape {telemetry.current_stage}</div>
              )}
            </div>
          </div>
        ) : isOffline ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#666' }}>Hors ligne</div>
          </div>
        ) : isPaused ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <RingProgress progress={status.progress || 0} hue={210} size={72} strokeWidth={8} color={activeFilamentColor ?? undefined} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: activeFilamentColor ?? 'hsl(210, 65%, 62%)', lineHeight: 1 }}>En pause</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
                <div style={{ fontSize: 12, color: activeFilamentColor ?? sub }}>Fin dans {fmtRelativeFuture(status.etaMin)}</div>
              </div>
              {telemetry?.nozzle_temp != null && (
                <div style={{ fontSize: 10, color: sub, marginTop: 3, fontVariantNumeric: 'tabular-nums' }}>
                  🌡 {telemetry.nozzle_temp}°{telemetry.bed_temp != null ? ` · lit ${telemetry.bed_temp}°` : ''}
                </div>
              )}
            </div>
          </div>
        ) : isPrinting ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <RingProgress progress={status.progress} hue={printer.hue} size={72} strokeWidth={8} color={activeFilamentColor} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.05, color: activeFilamentColor ?? undefined }}>
                {isPrinting ? 'En impression' : 'Impression'}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
                <div style={{ fontSize: 12, color: activeFilamentColor ?? sub }}>Fin dans {fmtRelativeFuture(status.etaMin)}</div>
              </div>
              {/* Telemetry row */}
              {telemetry && (telemetry.nozzle_temp != null || telemetry.layer_current != null) && (
                <div style={{ display: 'flex', gap: 8, marginTop: 5, flexWrap: 'wrap' }}>
                  {telemetry.nozzle_temp != null && (
                    <span style={kioskChipStyle}>
                      🌡 {telemetry.nozzle_temp}°{telemetry.bed_temp != null ? `·${telemetry.bed_temp}°` : ''}
                    </span>
                  )}
                  {telemetry.layer_current != null && telemetry.layer_total != null && (
                    <span style={kioskChipStyle}>
                      {telemetry.layer_current}/{telemetry.layer_total}
                    </span>
                  )}
                  {telemetry.speed_level && (
                    <span style={kioskChipStyle}>{telemetry.speed_level}</span>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : isReserved ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="clock" size={20} color="hsl(260, 62%, 56%)" stroke={1.8} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'hsl(260, 62%, 56%)' }}>Réservé</div>
              {currentJob && (
                <div style={{ fontWeight: 700, fontSize: 12, marginTop: 4 }}>{currentJob.firstName} {currentJob.lastName}</div>
              )}
            </div>
          </div>
        ) : isSoon ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="clock" size={20} color="hsl(42, 82%, 58%)" stroke={1.8} />
            <div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'hsl(42, 88%, 62%)', fontVariantNumeric: 'tabular-nums' }}>
                {fmtRelativeFuture(status.nextStartMin)}
              </div>
              <div style={{ fontSize: 10, color: sub }}>avant la prochaine impression</div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="check" size={20} color="hsl(145, 62%, 56%)" stroke={2.5} />
            <div style={{ fontSize: 20, fontWeight: 800, color: 'hsl(145, 68%, 60%)' }}>Disponible</div>
          </div>
        )}
        {/* Filaments chargés sur l'AMS - pas de nom transmis par l'imprimante, juste la couleur */}
        {printerFilaments.length > 0 && (
          <div style={{ marginTop: 10 }}>
            <div style={{ fontSize: 9.5, color: sub, marginBottom: 5, fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Filaments AMS
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {printerFilaments.map(c => (
                <div key={c.id} title="Couleur chargée sur l'AMS" style={{
                  width: 24, height: 24, borderRadius: 6,
                  background: c.hex_color,
                  border: swatchBorder(c.hex_color),
                }} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Timeline verticale proportionnelle */}
      <div style={{ position: 'relative', margin: '6px 8px 8px', height: `${WINDOW_H * PIXELS_PER_HOUR}px`, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(255,255,255,0.02)', borderRadius: 8, overflow: 'hidden' }}>

          {/* Ligne NOW (haut = maintenant) */}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: '#e05a3a', zIndex: 4 }} />

          {/* Repères horaires alignés sur l'horloge murale */}
          {hourMarkers.map(({ pct, label }) => {
            const topPx = Math.round(pct / 100 * TOTAL_HEIGHT_PX);
            return (
              <div key={label} style={{ position: 'absolute', top: `${topPx}px`, left: 0, right: 0, zIndex: 2 }}>
                <div style={{ height: 1, background: 'rgba(255,255,255,0.14)' }} />
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.36)', padding: '3px 6px', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>
                  {label}
                </div>
              </div>
            );
          })}

          {/* Blocs de réservation - hauteur proportionnelle à la durée */}
            {windowItems.map(r => {
            const visStart  = Math.max(r.startMin, elapsedMin);
            const visEnd    = Math.min(r.startMin + r.durationMin, elapsedMin + windowMin);
            const topPx     = Math.round((visStart - elapsedMin) / windowMin * TOTAL_HEIGHT_PX);
            const heightPx  = Math.round((visEnd - visStart) / windowMin * TOTAL_HEIGHT_PX);
            const minHeight = 20;
            const finalHeight = Math.max(heightPx, minHeight);
            const isLive    = r.startMin <= elapsedMin;
            const isTiny    = finalHeight < 28;
            const isCompact = finalHeight < 40;
            const nameFont  = isTiny ? 7.5 : isCompact ? 8.5 : 9;
            const timeFont  = isTiny ? 10 : isCompact ? 12 : 16;
            // Maintenance → orange ; actuel → filament ; suivants → blanc
            const isMaint     = r.isMaintenance === true;
            const slotAccent  = isMaint ? 'hsl(22, 72%, 64%)' : (isLive && activeFilamentColor ? activeFilamentColor : null);
            const blockColor  = slotAccent ?? 'rgba(255,255,255,0.75)';
            const borderColor = slotAccent ?? 'rgba(255,255,255,0.30)';
            const bgColor     = slotAccent
              ? `color-mix(in srgb, ${slotAccent} 22%, transparent)`
              : 'rgba(255,255,255,0.05)';
            return (
              <div key={r.id} style={{
                position: 'absolute',
                top: `${topPx}px`, height: `${finalHeight}px`,
                left: 34, right: 4,
                background: bgColor,
                borderLeft: `3px solid ${borderColor}`,
                borderRadius: 5, overflow: 'hidden',
                padding: isTiny ? '1px 5px' : '3px 7px', zIndex: 2,
                display: 'flex', flexDirection: 'column', justifyContent: 'center',
                gap: isTiny ? 0 : 3,
              }}>
                {!isTiny && (
                  <div style={{ fontSize: nameFont, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', color: 'rgba(255,255,255,0.55)', lineHeight: 1 }}>
                    {r.firstName} {r.lastName}
                  </div>
                )}
                <div style={{ fontSize: timeFont, fontWeight: 800, color: blockColor, fontVariantNumeric: 'tabular-nums', lineHeight: 1, whiteSpace: 'nowrap' }}>
                  {isTiny
                    ? `${fmtTimeRound(r.startMin)}–${fmtTimeRound(r.startMin + r.durationMin)}`
                    : `${fmtTime(r.startMin)}–${fmtTime(r.startMin + r.durationMin)}`}
                </div>
                {isLive && <div style={{ fontSize: 9, color: blockColor, fontWeight: 700 }}>● EN COURS</div>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
