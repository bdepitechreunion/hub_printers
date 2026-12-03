import React from 'react';
import { readableTextOn, safeFilamentColor } from '../../lib/colors.js';
import { parseAmsColors } from '../../lib/telemetry.js';
import { NOW_FIXED, fmtRelativeFuture, fmtTime, fmtTimeRound } from '../../lib/time.js';
import { FilamentSwatches } from '../../components/FilamentSwatches.jsx';
import { Icon } from '../../components/Icon.jsx';
import { ProgressRing } from '../../components/ProgressRing.jsx';
import { STATE_LABELS } from '../../components/StatePill.jsx';

/** Fenêtre affichée sur la frise : les 10 prochaines heures. */
const WINDOW_H = 10;
const WINDOW_MIN = WINDOW_H * 60;

const STATE_ICON = {
  available: 'check', soon_unavailable: 'clock', reserved: 'user',
  maintenance: 'wrench', error: 'wrench', offline: 'wifi',
};

export function KioskPrinterCard({ printer, status, reservations, maintenance, telemetry }) {
  const ams = React.useMemo(() => parseAmsColors(telemetry), [telemetry]);
  const rawFilamentColor = ams.colors.length ? ams.colors[ams.active ?? 0] : null;
  const activeFilamentColor = rawFilamentColor ? safeFilamentColor(rawFilamentColor) : null;
  // Créneau en cours : fond = couleur réelle du filament, texte noir ou blanc selon le contraste.
  const liveSlotStyle = rawFilamentColor ? { '--live-bg': rawFilamentColor, '--live-fg': readableTextOn(rawFilamentColor) } : null;

  const elapsedMin = (Date.now() - NOW_FIXED.getTime()) / 60_000;

  const windowItems = reservations
    .filter(r => r.printerId === printer.id)
    .filter(r => r.startMin + r.durationMin > elapsedMin && r.startMin < elapsedMin + WINDOW_MIN)
    .sort((a, b) => a.startMin - b.startMin);

  const currentJob = windowItems.find(r => r.startMin <= elapsedMin && !r.isMaintenance);
  const nextJob = windowItems.find(r => r.startMin > elapsedMin && !r.isMaintenance);

  // Repères horaires alignés sur l'horloge murale
  const nowMs = NOW_FIXED.getTime() + elapsedMin * 60_000;
  const hourMarkers = [];
  const firstHourMs = Math.ceil(nowMs / 3_600_000) * 3_600_000;
  for (let ms = firstHourMs; ms < nowMs + WINDOW_MIN * 60_000; ms += 3_600_000) {
    const pct = ((ms - NOW_FIXED.getTime()) / 60_000 - elapsedMin) / WINDOW_MIN * 100;
    hourMarkers.push({ pct, label: `${String(new Date(ms).getHours()).padStart(2, '0')}:00` });
  }

  const state = maintenance ? 'maintenance' : status.state;
  const isPrinting = state === 'printing' || state === 'soon_available';
  const isPaused = state === 'paused';
  const accent = (isPrinting || isPaused) && activeFilamentColor
    ? activeFilamentColor
    : `var(--st-${STATE_LABELS[state] ? state : 'offline'}-dot)`;

  // En pause, le statut fusionné ne porte pas la progression : on la reprend de la télémétrie.
  const progress = status.progress ?? (telemetry?.progress != null ? telemetry.progress / 100 : 0);
  const etaMin = status.etaMin ?? telemetry?.remaining_min ?? null;
  const who = currentJob?.firstName ? `${currentJob.firstName} ${currentJob.lastName}`.trim() : null;

  return (
    <article className="kcard" style={{ '--k-accent': accent }}>
      <div className="kcard__head">
        <h2 className="kcard__name">{printer.name}</h2>
        <span className="kcard__model">{printer.model.replace('Bambu Lab ', '')}</span>
      </div>

      <div className="kcard__status">
        {isPrinting || isPaused ? (
          <div className="kcard__state-row">
            <ProgressRing
              progress={progress}
              size={78} stroke={8}
              color={accent}
            />
            <div style={{ minWidth: 0 }}>
              <div className="kcard__state">{isPaused ? 'En pause' : 'En impression'}</div>
              {etaMin != null && <div className="kcard__eta">Fin dans {fmtRelativeFuture(etaMin)}</div>}
              {who && <div className="kcard__detail truncate"><strong>{who}</strong></div>}
            </div>
          </div>
        ) : (
          <div className="kcard__state-row">
            <span className="kcard__icon"><Icon name={STATE_ICON[state] || 'check'} size={26} stroke={2.2} /></span>
            <div style={{ minWidth: 0 }}>
              <div className="kcard__state">{STATE_LABELS[state] || 'Disponible'}</div>
              <StateDetail state={state} status={status} maintenance={maintenance} telemetry={telemetry} who={who} nextJob={nextJob} />
            </div>
          </div>
        )}

        {(isPrinting || isPaused) && telemetry && (
          <div className="kcard__chips">
            {telemetry.nozzle_temp != null && (
              <span className="chip"><Icon name="thermometer" size={13} />{telemetry.nozzle_temp}°{telemetry.bed_temp != null ? ` · ${telemetry.bed_temp}°` : ''}</span>
            )}
            {telemetry.layer_current != null && telemetry.layer_total != null && (
              <span className="chip"><Icon name="layers" size={13} />{telemetry.layer_current}/{telemetry.layer_total}</span>
            )}
            {telemetry.speed_level && <span className="chip"><Icon name="gauge" size={13} />{telemetry.speed_level}</span>}
          </div>
        )}

        {ams.colors.length > 0 && (
          <div className="kcard__ams">
            <span className="eyebrow">AMS</span>
            <FilamentSwatches colors={ams.colors} active={isPrinting || isPaused ? ams.active : null} />
          </div>
        )}
      </div>

      <div className="ktl" aria-label={`Planning des ${WINDOW_H} prochaines heures`}>
        <div className="ktl__now" />
        {hourMarkers.map(({ pct, label }) => (
          <div key={label} className="ktl__hour" style={{ top: `${pct}%` }}>
            <div className="ktl__hour-line" />
            <span className="ktl__hour-label">{label}</span>
          </div>
        ))}

        {windowItems.length === 0 && <div className="ktl__free">Aucune réservation</div>}

        {windowItems.map(r => {
          const visStart = Math.max(r.startMin, elapsedMin);
          const visEnd = Math.min(r.startMin + r.durationMin, elapsedMin + WINDOW_MIN);
          const topPct = (visStart - elapsedMin) / WINDOW_MIN * 100;
          const heightPct = (visEnd - visStart) / WINDOW_MIN * 100;
          const isLive = r.startMin <= elapsedMin;
          const isMaint = r.isMaintenance === true;
          // Très court : l'heure seule ; court (< 1 h) : nom et heure sur une ligne ; sinon sur deux lignes.
          const tiny = heightPct < 5;
          const short = !tiny && heightPct < 10;
          const cls = ['kslot', isLive && !isMaint && 'kslot--live', isMaint && 'kslot--maint', (tiny || short) && 'kslot--tiny'].filter(Boolean).join(' ');
          return (
            // 1 px de marge en haut et en bas : deux réservations qui se suivent restent distinctes.
            <div key={r.id} className={cls} style={{ top: `calc(${topPct}% + 1px)`, height: `calc(${heightPct}% - 2px)`, ...(isLive && !isMaint ? liveSlotStyle : null) }}>
              {!tiny && (
                <div className="kslot__name">{isMaint ? 'Maintenance' : `${r.firstName} ${r.lastName}`}</div>
              )}
              <div className="kslot__time">
                {tiny
                  ? `${fmtTimeRound(r.startMin)} - ${fmtTimeRound(r.startMin + r.durationMin)}`
                  : `${fmtTime(r.startMin)} - ${fmtTime(r.startMin + r.durationMin)}`}
              </div>
              {isLive && !tiny && !short && !isMaint && <div className="kslot__live">En cours</div>}
            </div>
          );
        })}
      </div>
    </article>
  );
}

function StateDetail({ state, status, maintenance, telemetry, who, nextJob }) {
  switch (state) {
    case 'maintenance':
      return (
        <>
          <div className="kcard__detail">{maintenance?.message}</div>
          {maintenance?.return_at && (
            <div className="kcard__detail">
              Retour {new Date(maintenance.return_at).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
        </>
      );
    case 'error':
      return (
        <div className="kcard__detail">
          {telemetry?.error_code ? <>Code <strong>{telemetry.error_code}</strong></> : 'Intervention requise'}
          {telemetry?.current_stage != null && <> · étape {telemetry.current_stage}</>}
        </div>
      );
    case 'offline':
      return <div className="kcard__detail">Imprimante non joignable</div>;
    case 'reserved':
      return who ? <div className="kcard__detail truncate"><strong>{who}</strong></div> : null;
    case 'soon_unavailable':
      return <div className="kcard__eta">Prochaine dans {fmtRelativeFuture(status.nextStartMin)}</div>;
    default:
      return (
        <div className="kcard__detail">
          {nextJob ? <>Libre jusqu'à <strong className="tnum">{fmtTime(nextJob.startMin)}</strong></> : 'Libre toute la journée'}
        </div>
      );
  }
}
