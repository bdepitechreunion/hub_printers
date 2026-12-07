import React from 'react';
import { PRINTERS, printerById } from '../../lib/printers.js';
import { findNextAvailable } from '../../lib/schedule.js';
import { NOW_FIXED, holdClock, fmtDayLabel, fmtDuration, fmtRelativeFuture, fmtTime, getNextSlotOffset } from '../../lib/time.js';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { Overlay, SectionHead } from '../../components/Overlay.jsx';
import './planning.css';

const DURATION_OPTIONS = [30, 60, 90, 120, 180, 240, 360, 480];

export function ReserveModal({ open, onClose, onConfirm, defaultPrinterId, defaultStartMin = null, reservations, slotSize, reservationCount24h = 0, reservationLimit = 5, canBookAsBde = false }) {
  const [printerId, setPrinterId] = React.useState(defaultPrinterId || PRINTERS[0].id);
  const [durationMin, setDurationMin] = React.useState(60);
  const [project, setProject] = React.useState('');
  const [chosenStart, setChosenStart] = React.useState(null);
  const [asBde, setAsBde] = React.useState(false);
  // Lu à l'ouverture seulement : le realtime ne doit pas réinitialiser le formulaire.
  const reservationsRef = React.useRef(reservations);
  reservationsRef.current = reservations;

  // Les créneaux proposés sont calés sur NOW_FIXED : pas de recalage pendant le choix.
  React.useEffect(() => (open ? holdClock() : undefined), [open]);

  React.useEffect(() => {
    if (!open) return;
    const pid = defaultPrinterId || PRINTERS[0].id;
    setPrinterId(pid);
    setProject('');
    setAsBde(false);
    if (defaultStartMin == null) {
      setChosenStart(null);
      setDurationMin(60);
      return;
    }
    // Créneau cliqué sur la frise : durée par défaut 1 h, raccourcie si la réservation suivante arrive avant.
    const nextStart = Math.min(Infinity, ...reservationsRef.current
      .filter(r => r.printerId === pid && r.startMin >= defaultStartMin)
      .map(r => r.startMin));
    const fit = Math.floor((nextStart - defaultStartMin) / slotSize) * slotSize;
    setDurationMin(Math.max(slotSize, Math.min(60, fit)));
    setChosenStart(defaultStartMin);
  }, [open, defaultPrinterId, defaultStartMin, slotSize]);

  if (!open) return null;

  const printer = printerById(printerId);
  const slotOffset = getNextSlotOffset(slotSize);
  const currentSlotStart = -((NOW_FIXED.getHours() * 60 + NOW_FIXED.getMinutes()) % slotSize);
  const currentSlotIsFree = !reservations.some(r =>
    r.printerId === printerId &&
    currentSlotStart < r.startMin + r.durationMin &&
    currentSlotStart + durationMin > r.startMin
  );

  const isFreeFor = (start, dur) => !reservations.some(r =>
    r.printerId === printerId && start < r.startMin + r.durationMin && start + dur > r.startMin
  );

  const candidates = [];
  if (currentSlotIsFree) candidates.push(currentSlotStart);

  let cursor = slotOffset;
  for (let i = 0; i < 5; i++) {
    const next = findNextAvailable(reservations, printerId, durationMin, slotSize, cursor, slotOffset);
    candidates.push(next);
    cursor = next + slotSize;
  }

  // Le créneau choisi sur la frise apparaît en tête de liste s'il n'y est pas déjà.
  if (chosenStart != null && !candidates.includes(chosenStart) && isFreeFor(chosenStart, durationMin)) {
    candidates.unshift(chosenStart);
  }
  const startMin = chosenStart != null && candidates.includes(chosenStart) ? chosenStart : candidates[0];
  // Les réservations au nom du BDE ne comptent pas dans le quota personnel.
  const limitReached = !asBde && reservationCount24h >= reservationLimit;
  const slotCount = Math.ceil(durationMin / slotSize);

  return (
    <Overlay
      variant="dialog"
      width={580}
      onClose={onClose}
      title="Nouvelle réservation"
      subtitle="Choisis une durée, on te propose les prochains créneaux libres."
      footer={
        <>
          <span className={`quota${limitReached ? ' quota--full' : ''}`}>
            {asBde ? 'Réservation BDE, hors quota' : `${reservationCount24h}/${reservationLimit} réservations sur 24h`}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <Btn variant="ghost" onClick={onClose}>Annuler</Btn>
            <Btn
              variant="primary"
              icon="check"
              disabled={limitReached}
              onClick={() => onConfirm({ printerId, startMin, durationMin, project: project || 'Impression', asBde: canBookAsBde && asBde })}
            >
              Confirmer {fmtTime(startMin)}
            </Btn>
          </div>
        </>
      }
    >
      {canBookAsBde && (
        <section>
          <SectionHead title="Réserver au nom de" />
          <div className="segmented reserve-as" role="radiogroup" aria-label="Réserver au nom de">
            <button type="button" role="radio" className="segmented__btn" aria-checked={!asBde} aria-selected={!asBde} onClick={() => setAsBde(false)}>
              <Icon name="user" size={14} />Moi
            </button>
            <button type="button" role="radio" className="segmented__btn" aria-checked={asBde} aria-selected={asBde} onClick={() => setAsBde(true)}>
              <Icon name="printer" size={14} />BDE EPITECH
            </button>
          </div>
          {asBde && <div className="subtle" style={{ fontSize: 'var(--fs-xs)', marginTop: 6 }}>Affichée « BDE EPITECH » dans le planning, hors quota personnel.</div>}
        </section>
      )}

      <section>
        <SectionHead title="Imprimante" />
        <div className="choice-grid choice-grid--printers" role="radiogroup" aria-label="Imprimante">
          {PRINTERS.map(p => (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={p.id === printerId}
              className="choice"
              style={{ '--hue': p.hue }}
              onClick={() => { setPrinterId(p.id); setChosenStart(null); }}
            >
              <span className="printer-swatch" />
              <span className="choice__name">{p.name}</span>
              <span className="choice__sub">{p.size === 'large' ? 'P1S' : 'A1 Mini'}</span>
            </button>
          ))}
        </div>
      </section>

      <section>
        <SectionHead title="Durée" action={<span className="duration-value">{fmtDuration(durationMin)}</span>} />
        <div className="choice-grid choice-grid--durations" role="radiogroup" aria-label="Durée">
          {DURATION_OPTIONS.map(d => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={durationMin === d}
              className="choice choice--duration"
              onClick={() => setDurationMin(d)}
            >
              {fmtDuration(d)}
            </button>
          ))}
        </div>
        <input
          className="range"
          type="range"
          min={30} max={480} step={30}
          value={durationMin}
          aria-label="Durée précise"
          onChange={(e) => setDurationMin(parseInt(e.target.value))}
        />
        <div className="subtle" style={{ fontSize: 'var(--fs-xs)', marginTop: 4 }}>
          {slotCount} créneau{slotCount > 1 ? 'x' : ''} de {slotSize} min
        </div>
      </section>

      <section>
        <label htmlFor="reserve-project" className="section-head">
          <span className="eyebrow">Nom du projet <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>(optionnel)</span></span>
        </label>
        <input
          id="reserve-project"
          className="field"
          type="text"
          value={project}
          onChange={(e) => setProject(e.target.value)}
          placeholder="Boîtier Raspberry Pi…"
        />
      </section>

      <section>
        <SectionHead title={`Créneaux libres sur ${printer.name}`} />

        {currentSlotIsFree && currentSlotStart <= 0 ? (
          <div className="banner st-available" style={{ marginBottom: 10 }}>
            <Icon name="check" size={15} style={{ marginTop: 1 }} />
            <div className="banner__body">Le créneau en cours est libre : tu peux imprimer dès maintenant.</div>
          </div>
        ) : candidates[0] > 0 && (
          <div className="banner st-soon_unavailable" style={{ marginBottom: 10 }}>
            <Icon name="clock" size={15} style={{ marginTop: 1 }} />
            <div className="banner__body">Rien de libre maintenant - prochain créneau dans {fmtRelativeFuture(candidates[0])}.</div>
          </div>
        )}

        <div className="list" role="radiogroup" aria-label="Créneau">
          {candidates.map((s, i) => (
            <button key={i} type="button" role="radio" aria-checked={s === startMin} className="slot-option" onClick={() => setChosenStart(s)}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="slot-option__radio" />
                <span className="slot-option__time">{fmtTime(s)} - {fmtTime(s + durationMin)}</span>
              </span>
              <span className="slot-option__when">
                {fmtDayLabel(s)}
                {s > 0 && <span className="slot-option__rel">dans {fmtRelativeFuture(s)}</span>}
              </span>
            </button>
          ))}
        </div>
      </section>
    </Overlay>
  );
}
