import { printerById } from '../../lib/printers.js';
import { computePrinterStatus } from '../../lib/schedule.js';
import { parseActiveFilamentColor, parseAmsColors } from '../../lib/telemetry.js';
import { fmtDuration, fmtRelativeFuture, fmtTime } from '../../lib/time.js';
import { Avatar } from '../../components/Avatar.jsx';
import { Btn, IconButton } from '../../components/Button.jsx';
import { EmptyState } from '../../components/EmptyState.jsx';
import { FilamentSwatches } from '../../components/FilamentSwatches.jsx';
import { Icon } from '../../components/Icon.jsx';
import { Overlay, SectionHead } from '../../components/Overlay.jsx';
import { ProgressRing } from '../../components/ProgressRing.jsx';
import { StatePill } from '../../components/StatePill.jsx';
import './planning.css';

const fmtClock = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export function PrinterDetailPanel({ open, printerId, onClose, reservations, me, onReserve, onCancel, telemetry = null, maintenance = null, onClaimRunningPrint = null }) {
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
  const queue = upcoming.filter(r => r.startMin > 0);
  const recent = items.filter(r => r.startMin + r.durationMin <= 0).reverse().slice(0, 5);
  const currentJob = upcoming.find(r => r.startMin <= 0);
  const currentJobIsUnassigned = !!currentJob && !currentJob.login;
  const ams = parseAmsColors(tel);
  const liveColor = parseActiveFilamentColor(tel);

  return (
    <Overlay
      variant="drawer"
      width={520}
      onClose={onClose}
      hideHeader
      labelledBy="printer-detail-title"
      footer={
        <>
          <span className="quota">{queue.length} réservation{queue.length > 1 ? 's' : ''} à venir</span>
          <Btn variant="primary" icon="plus" onClick={() => onReserve(printerId)} disabled={isMaint}>Réserver</Btn>
        </>
      }
    >
      <div className="hero" style={{ '--hue': printer.hue }}>
        <div className="hero__top">
          <span className="hero__badge"><Icon name="printer" size={22} /></span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 id="printer-detail-title" className="hero__name">{printer.name}</h2>
            <div className="muted" style={{ fontSize: 'var(--fs-sm)' }}>{printer.model}</div>
          </div>
          <IconButton icon="close" label="Fermer" onClick={onClose} />
        </div>

        <div><StatePill state={effectiveState} /></div>

        {(isPrinting || isPaused) && status.progress != null && (
          <div className="hero__progress">
            <ProgressRing
              progress={status.progress}
              size={68}
              color={isPaused ? 'var(--st-paused-dot)' : (liveColor || 'var(--st-printing-dot)')}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: 'var(--fs-md)' }}>
                {isPaused ? 'Impression en pause' : `Fin dans ${fmtRelativeFuture(status.etaMin)}`}
              </div>
              {tel?.current_file && (
                <div className="hero__file">
                  <Icon name="file" size={13} />
                  <span className="truncate">{tel.current_file}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {isMaint && (
        <div className="banner st-maintenance">
          <Icon name="wrench" size={16} style={{ marginTop: 1 }} />
          <div>
            <div className="banner__title">En maintenance</div>
            <div className="banner__body">{maintenance.message}</div>
            {maintenance.return_at && (
              <div className="banner__meta">
                Retour estimé {new Date(maintenance.return_at).toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
          </div>
        </div>
      )}

      {isError && (
        <div className="banner st-error">
          <Icon name="wrench" size={16} style={{ marginTop: 1 }} />
          <div>
            <div className="banner__title">Erreur détectée</div>
            {tel?.error_code && <div className="banner__body">Code d'erreur : {tel.error_code}</div>}
            {tel?.current_stage != null && <div className="banner__meta">Étape : {tel.current_stage}</div>}
          </div>
        </div>
      )}

      {isOffline && (
        <div className="banner st-offline">
          <Icon name="wifi" size={16} style={{ marginTop: 1 }} />
          <div className="banner__body">Imprimante hors ligne ou non joignable.</div>
        </div>
      )}

      {tel && (
        <section>
          <SectionHead title="Télémétrie en direct" />
          {!telIsFresh && (
            <div className="banner st-soon_unavailable" style={{ marginBottom: 10 }}>
              <Icon name="clock" size={15} style={{ marginTop: 1 }} />
              <div className="banner__body">
                Donnée ancienne, mise à jour {tel.updated_at ? fmtClock(tel.updated_at) : 'inconnue'}
              </div>
            </div>
          )}
          <div className="tel-grid">
            {tel.nozzle_temp != null && <TelStat label="Buse" value={`${tel.nozzle_temp}°C`} icon="thermometer" hot={tel.nozzle_temp > 180} />}
            {tel.bed_temp != null && <TelStat label="Plateau" value={`${tel.bed_temp}°C`} icon="flame" hot={tel.bed_temp > 40} />}
            {tel.chamber_temp != null && <TelStat label="Chambre" value={`${tel.chamber_temp}°C`} icon="thermometer" />}
            {tel.layer_current != null && tel.layer_total != null && <TelStat label="Couche" value={`${tel.layer_current} / ${tel.layer_total}`} icon="layers" />}
            {tel.remaining_min != null && (isPrinting || isPaused) && <TelStat label="Restant" value={fmtDuration(tel.remaining_min)} icon="clock" />}
            {tel.speed_level && (isPrinting || isPaused) && <TelStat label="Vitesse" value={tel.speed_level} icon="gauge" />}
            {tel.current_file && (isPrinting || isPaused) && <TelStat label="Fichier" value={tel.current_file.replace(/\.gcode$/i, '')} icon="file" />}
          </div>
          {ams.colors.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <SectionHead title="Filaments AMS" />
              <FilamentSwatches colors={ams.colors} active={isPrinting || isPaused ? ams.active : null} size={26} />
            </div>
          )}
          {tel.updated_at && telIsFresh && <div className="tel-meta">Mis à jour à {fmtClock(tel.updated_at)}</div>}
        </section>
      )}

      {currentJob && (
        <section>
          <SectionHead title="Créneau en cours" />
          <div className="current-job">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar first={currentJob.firstName || 'Impression'} last={currentJob.lastName || 'non assignée'} hue={printer.hue} size={36} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 650 }}>{currentJob.firstName} {currentJob.lastName}</div>
                <div className="muted truncate" style={{ fontSize: 'var(--fs-xs)' }}>
                  {currentJob.project} · {fmtTime(currentJob.startMin)} - {fmtTime(currentJob.startMin + currentJob.durationMin)}
                </div>
              </div>
            </div>

            {currentJobIsUnassigned && me && (isPrinting || isPaused) && !isMaint && !isError && !isOffline && onClaimRunningPrint && (
              <div className="current-job__claim">
                <span>Lancée depuis Bambu Studio, pas encore affectée. C'est la tienne ?</span>
                <span style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {me.isAdmin && <Btn variant="secondary" size="sm" onClick={() => onClaimRunningPrint(printerId, true)}>Au BDE</Btn>}
                  <Btn variant="primary" size="sm" onClick={() => onClaimRunningPrint(printerId)}>M'affecter</Btn>
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      <section>
        <SectionHead title="File d'attente" count={queue.length} />
        <div className="list">
          {queue.length === 0 ? (
            <EmptyState icon="calendar" text="Aucun créneau réservé après l'impression actuelle" />
          ) : (
            queue.map((r, i) => <QueueItem key={r.id} r={r} index={i + 1} me={me} hue={printer.hue} onCancel={onCancel} />)
          )}
        </div>
      </section>

      {recent.length > 0 && (
        <section>
          <SectionHead title="Historique récent" />
          <div className="list">
            {recent.map(r => <QueueItem key={r.id} r={r} me={me} hue={printer.hue} historic />)}
          </div>
        </section>
      )}
    </Overlay>
  );
}

function TelStat({ label, value, icon, hot }) {
  return (
    <div className={`tel${hot ? ' tel--hot' : ''}`}>
      <span className="tel__label"><Icon name={icon} size={11} />{label}</span>
      <span className="tel__value" title={value}>{value}</span>
    </div>
  );
}

function QueueItem({ r, index, me, hue, historic, onCancel }) {
  const isMine = !!me && r.login === me.login;
  return (
    <div className={`row${isMine && !historic ? ' row--mine' : ''}${historic ? ' row--past' : ''}`}>
      {index !== undefined && <span className="row__index tnum">{index}</span>}
      <Avatar first={r.firstName} last={r.lastName} hue={hue} size={30} />
      <div className="row__main">
        <div className="row__title">
          <span className="truncate">{r.firstName} {r.lastName}</span>
          {isMine && <span className="tag-me">toi</span>}
        </div>
        <div className="row__sub truncate">
          {fmtTime(r.startMin)} - {fmtTime(r.startMin + r.durationMin)} · {fmtDuration(r.durationMin)} · {r.project}
        </div>
      </div>
      {isMine && !historic && onCancel && (
        <IconButton icon="trash" label="Annuler ma réservation" tone="danger" onClick={() => onCancel(r.id)} />
      )}
    </div>
  );
}
