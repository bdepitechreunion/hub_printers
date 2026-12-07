import React from 'react';
import { addPrinterNote, deletePrinterNote, loadPrinterNotes } from '../../api/printers.js';
import { findNextAvailable } from '../../lib/schedule.js';
import { parseActiveFilamentColor, parseAmsColors } from '../../lib/telemetry.js';
import { NOW_FIXED, fmtRelativeFuture, fmtTime, getNextSlotOffset } from '../../lib/time.js';
import { Btn, IconButton } from '../../components/Button.jsx';
import { FilamentSwatches } from '../../components/FilamentSwatches.jsx';
import { Icon } from '../../components/Icon.jsx';
import { SectionHead } from '../../components/Overlay.jsx';
import { StatePill } from '../../components/StatePill.jsx';
import { Timeline } from './Timeline.jsx';

export function PrinterCard({ printer, status, reservations, allReservations, me, onSlotClick, onReserve, onOpenDetail, onCancel, onClaim, slotSize, density, searchQuery, hourSpan = 24, maintenance = null, telemetry = null }) {
  const HOURS = hourSpan;
  const PIXELS_PER_HOUR = density === 'compact' ? 36 : density === 'comfy' ? 64 : 48;
  const slotOffset = getNextSlotOffset(slotSize);

  const ams = React.useMemo(() => parseAmsColors(telemetry), [telemetry]);
  const liveColor = parseActiveFilamentColor(telemetry);

  const items = reservations
    .filter(r => r.printerId === printer.id)
    .filter(r => r.startMin + r.durationMin > 0 && r.startMin < HOURS * 60)
    .sort((a, b) => a.startMin - b.startMin);

  const nextStart = findNextAvailable(allReservations, printer.id, slotSize, slotSize, slotOffset, slotOffset);
  const elapsedMin = (Date.now() - NOW_FIXED.getTime()) / 60_000;
  const currentJob = items.find(r => r.startMin <= elapsedMin && r.startMin + r.durationMin > elapsedMin);
  const state = maintenance ? 'maintenance' : status.state;
  const isActive = state === 'printing' || state === 'soon_available' || state === 'paused';

  return (
    <article className="pcard" style={{ '--hue': printer.hue }}>
      <button type="button" className="pcard__head" onClick={onOpenDetail} aria-label={`Détails de ${printer.name}`}>
        <span className="printer-swatch" />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="pcard__name truncate" style={{ display: 'block' }}>{printer.name}</span>
          <span className="pcard__model" style={{ display: 'block' }}>{printer.model}</span>
        </span>
        <StatePill state={state} compact />
        <Icon name="chevron-right" size={16} className="pcard__chev" />
      </button>

      <div className="pcard__body">
        <PrinterStatus state={state} status={status} maintenance={maintenance} telemetry={telemetry} currentJob={currentJob} liveColor={liveColor} />

        {telemetry && !maintenance && (telemetry.nozzle_temp != null || telemetry.layer_current != null || (telemetry.speed_level && isActive)) && (
          <div className="chips">
            {telemetry.nozzle_temp != null && (
              <span className="chip"><Icon name="thermometer" size={11} />{telemetry.nozzle_temp}°{telemetry.bed_temp != null ? ` · ${telemetry.bed_temp}°` : ''}</span>
            )}
            {telemetry.layer_current != null && telemetry.layer_total != null && (
              <span className="chip"><Icon name="layers" size={11} />{telemetry.layer_current}/{telemetry.layer_total}</span>
            )}
            {telemetry.speed_level && isActive && <span className="chip"><Icon name="gauge" size={11} />{telemetry.speed_level}</span>}
          </div>
        )}

        {ams.colors.length > 0 && (
          <div className="pcard__section">
            <SectionHead title="Filaments AMS" />
            <FilamentSwatches colors={ams.colors} active={isActive ? ams.active : null} />
          </div>
        )}

        {me && <PrinterNotes printer={printer} me={me} />}
      </div>

      <div className="pcard__cta">
        {maintenance ? (
          <Btn variant="soft" size="sm" full disabled icon="wrench">Indisponible</Btn>
        ) : (
          <Btn variant="secondary" size="sm" full icon="plus" onClick={() => onReserve(printer.id)}>
            Réserver <span className="subtle tnum">· dès {fmtTime(nextStart)}</span>
          </Btn>
        )}
      </div>

      <div className="pcard__timeline">
        <Timeline
          hours={HOURS}
          pixelsPerHour={PIXELS_PER_HOUR}
          slotSize={slotSize}
          items={items}
          me={me}
          density={density}
          searchQuery={searchQuery}
          onSlotClick={maintenance ? null : ((min) => onSlotClick && onSlotClick(printer.id, min))}
          onItemCancel={onCancel}
          onItemClaim={onClaim ? () => onClaim(printer.id) : undefined}
          activeFilamentColor={ams.colors.length ? ams.colors[ams.active ?? 0] : null}
        />
      </div>
    </article>
  );
}

function PrinterStatus({ state, status, maintenance, telemetry, currentJob, liveColor }) {
  if (state === 'maintenance') {
    return (
      <div className="banner st-maintenance">
        <Icon name="wrench" size={15} style={{ marginTop: 1 }} />
        <div>
          <div className="banner__title">{maintenance.message || 'En maintenance'}</div>
          {maintenance.return_at && (
            <div className="banner__meta">
              Retour estimé {new Date(maintenance.return_at).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
            </div>
          )}
        </div>
      </div>
    );
  }
  if (state === 'printing' || state === 'soon_available' || state === 'paused') {
    // En pause, le statut fusionné ne porte pas la progression : on la reprend de la télémétrie.
    const progress = status.progress ?? (telemetry?.progress != null ? telemetry.progress / 100 : null);
    const etaMin = status.etaMin ?? telemetry?.remaining_min ?? null;
    const pct = Math.round((progress || 0) * 100);
    const paused = state === 'paused';
    return (
      <div className="pstatus">
        <div className="pstatus__row">
          <span className="pstatus__big">{progress == null ? 'Pause' : `${pct}%`}</span>
          <span className="pstatus__meta">
            {paused ? 'en pause' : etaMin == null ? '' : fmtRelativeFuture(etaMin) === 'maintenant' ? 'fin imminente' : `fin dans ${fmtRelativeFuture(etaMin)}`}
          </span>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progression">
          <div className="progress__bar" style={{ width: `${pct}%`, '--bar': paused ? 'var(--st-paused-dot)' : (liveColor || 'var(--st-printing-dot)') }} />
        </div>
        {currentJob?.login && <div className="pstatus__meta truncate">{currentJob.firstName} {currentJob.lastName}</div>}
      </div>
    );
  }
  if (state === 'error') {
    return (
      <div className="banner st-error">
        <Icon name="wrench" size={15} style={{ marginTop: 1 }} />
        <div>
          <div className="banner__title">Erreur détectée</div>
          {telemetry?.error_code && <div className="banner__meta">Code {telemetry.error_code}</div>}
        </div>
      </div>
    );
  }
  if (state === 'offline') {
    return <div className="pstatus__line st-offline"><Icon name="wifi" size={14} />Imprimante non joignable</div>;
  }
  if (state === 'reserved') {
    return (
      <div className="pstatus">
        <div className="pstatus__line st-reserved"><Icon name="user" size={14} />Créneau en cours</div>
        {currentJob && (
          <div>
            <div className="pstatus__who truncate">{currentJob.firstName} {currentJob.lastName}</div>
            <div className="pstatus__meta">{fmtTime(currentJob.startMin)} - {fmtTime(currentJob.startMin + currentJob.durationMin)}</div>
          </div>
        )}
      </div>
    );
  }
  if (state === 'soon_unavailable') {
    return <div className="pstatus__line st-soon_unavailable"><Icon name="clock" size={14} />Réservée dans {fmtRelativeFuture(status.nextStartMin)}</div>;
  }
  return <div className="pstatus__line st-available"><Icon name="check" size={14} stroke={2.2} />Prête à imprimer</div>;
}

function PrinterNotes({ printer, me }) {
  const [notes, setNotes] = React.useState([]);
  const [noteInput, setNoteInput] = React.useState('');
  const [showNoteInput, setShowNoteInput] = React.useState(false);
  const [noteLoading, setNoteLoading] = React.useState(false);

  React.useEffect(() => {
    loadPrinterNotes(printer.id).then(setNotes);
  }, [printer.id]);

  const handleAddNote = async () => {
    if (!noteInput.trim() || !me) return;
    setNoteLoading(true);
    const ok = await addPrinterNote(printer.id, noteInput.trim(), me);
    if (ok) {
      loadPrinterNotes(printer.id).then(setNotes);
      setNoteInput('');
      setShowNoteInput(false);
    }
    setNoteLoading(false);
  };

  const handleDeleteNote = async (noteId) => {
    const ok = await deletePrinterNote(noteId);
    if (ok) setNotes(prev => prev.filter(n => n.id !== noteId));
  };

  const cancel = () => { setShowNoteInput(false); setNoteInput(''); };

  return (
    <div className="pcard__section">
      <SectionHead
        title="Notes"
        count={notes.length || null}
        action={!showNoteInput && <IconButton icon="plus" label="Ajouter une note" size="sm" onClick={() => setShowNoteInput(true)} />}
      />
      {notes.slice(0, 2).map(note => {
        const canDelete = me.isAdmin || me.login === note.author_login;
        return (
          <div key={note.id} className={`note${canDelete ? ' note--deletable' : ''}`}>
            <div>{note.content}</div>
            <div className="note__author">{note.author_name}</div>
            {canDelete && <IconButton icon="close" label="Supprimer la note" size="sm" tone="danger" iconSize={11} onClick={() => handleDeleteNote(note.id)} />}
          </div>
        );
      })}
      {notes.length === 0 && !showNoteInput && <div className="subtle" style={{ fontSize: 'var(--fs-xs)' }}>Aucune note pour l'instant</div>}
      {showNoteInput && (
        <div className="note-form">
          <textarea
            className="field"
            autoFocus
            value={noteInput}
            onChange={e => setNoteInput(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddNote(); }
              if (e.key === 'Escape') cancel();
            }}
            placeholder="Ex : plateau à nettoyer, buse changée…"
            rows={2}
            aria-label="Nouvelle note"
          />
          <div className="note-form__actions">
            <Btn variant="primary" size="sm" style={{ flex: 1 }} onClick={handleAddNote} disabled={noteLoading || !noteInput.trim()}>
              {noteLoading ? 'Envoi…' : 'Publier'}
            </Btn>
            <Btn variant="ghost" size="sm" onClick={cancel}>Annuler</Btn>
          </div>
        </div>
      )}
    </div>
  );
}
