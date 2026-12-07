import { NOW_FIXED, fmtDuration, fmtTime, getNextSlotOffset } from '../../lib/time.js';
import { Icon } from '../../components/Icon.jsx';
import { isBdeReservation } from '../../lib/bde.js';
import { readableTextOn } from '../../lib/colors.js';

/**
 * Frise verticale des prochaines heures (0 = maintenant, en haut).
 * - Graduation calée sur l'horloge réelle (19:00, 20:00…), pas sur « maintenant + n h ».
 * - Les créneaux libres consécutifs forment une plage visible (« Libre · 2h30 ») ;
 *   chaque créneau de la plage est un bouton qui ouvre la réservation à cette heure.
 */
export function Timeline({ hours, pixelsPerHour, slotSize, items, me, density, searchQuery, onSlotClick, onItemCancel, onItemClaim, activeFilamentColor }) {
  const totalMin = hours * 60;
  const height = hours * pixelsPerHour;
  const y = (min) => (min / 60) * pixelsPerHour;
  const slotOffset = getNextSlotOffset(slotSize);
  const minutesNow = NOW_FIXED.getHours() * 60 + NOW_FIXED.getMinutes();
  const q = (searchQuery || '').toLowerCase();

  // Repères horaires réels et lignes de demi-heure
  const hourOffset = (60 - (minutesNow % 60)) % 60;
  const hourMarks = [];
  for (let m = hourOffset; m < totalMin; m += 60) hourMarks.push(m);
  const slotMarks = [];
  for (let m = slotOffset; m < totalMin; m += slotSize) if (!hourMarks.includes(m)) slotMarks.push(m);

  // Plages libres = suites de créneaux sans réservation
  const isFree = (start) => !items.some(r => start < r.startMin + r.durationMin && start + slotSize > r.startMin);
  const freeRanges = [];
  for (let s = slotOffset; s + slotSize <= totalMin; s += slotSize) {
    if (!isFree(s)) continue;
    const last = freeRanges[freeRanges.length - 1];
    if (last && last.end === s) last.end = s + slotSize;
    else freeRanges.push({ start: s, end: s + slotSize });
  }

  return (
    <div className="tl">
      <div className="tl__ruler" style={{ height }} aria-hidden="true">
        <span className="tl__label tl__label--now" style={{ top: 0 }}>{fmtTime(0)}</span>
        {hourMarks.filter(m => m >= 20).map(m => (
          <span key={m} className="tl__label" style={{ top: y(m) }}>{fmtTime(m)}</span>
        ))}
      </div>

      <div className="tl__lanes" style={{ height }}>
        {hourMarks.map(m => <div key={`h${m}`} className="tl__line" style={{ top: y(m) }} />)}
        {slotMarks.map(m => <div key={`s${m}`} className="tl__line tl__line--half" style={{ top: y(m) }} />)}

        {/* Avant le prochain créneau entier : le créneau en cours */}
        {slotOffset > 0 && <div className="tl__elapsed" style={{ height: y(slotOffset) }} />}

        {onSlotClick && freeRanges.map(range => {
          const slots = [];
          for (let s = range.start; s < range.end; s += slotSize) slots.push(s);
          const tall = y(range.end - range.start) >= 52;
          return (
            <div key={range.start} className="tl__free" style={{ top: y(range.start), height: y(range.end - range.start) }}>
              {tall && <span className="tl__free-label">Libre · {fmtDuration(range.end - range.start)}</span>}
              {slots.map(s => (
                <button
                  key={s}
                  type="button"
                  className="tl__slot"
                  style={{ top: y(s - range.start), height: y(slotSize) }}
                  onClick={() => onSlotClick(s)}
                  aria-label={`Réserver à partir de ${fmtTime(s)}`}
                >
                  <Icon name="plus" size={12} stroke={2.2} />
                  <span className="tnum">{fmtTime(s)}</span>
                </button>
              ))}
            </div>
          );
        })}

        {items.map(r => {
          const visStart = Math.max(0, r.startMin);
          const visEnd = Math.min(totalMin, r.startMin + r.durationMin);
          const h = y(visEnd - visStart);
          const isMine = !!me && r.login === me.login;
          const isLive = r.startMin <= 0 && r.startMin + r.durationMin > 0;
          const matchesSearch = !!q && `${r.firstName} ${r.lastName}`.toLowerCase().includes(q);
          return (
            <ReservationBlock
              key={r.id}
              r={r}
              top={y(visStart)}
              height={h}
              isMine={isMine}
              isLive={isLive}
              dimmed={!!q && !matchesSearch}
              highlighted={matchesSearch}
              compact={density === 'compact' || h < 44}
              onCancel={isMine ? onItemCancel : undefined}
              onClaim={r.isUnassigned && onItemClaim ? () => onItemClaim(r) : undefined}
              liveColor={isLive ? activeFilamentColor : null}
            />
          );
        })}

        <div className="tl__now" aria-hidden="true">
          <span className="tl__now-dot" />
          <span className="tl__now-line" />
        </div>
      </div>
    </div>
  );
}

function ReservationBlock({ r, top, height, isMine, isLive, dimmed, highlighted, compact, onCancel, onClaim, liveColor }) {
  const isMaintenance = r.isMaintenance === true;
  const cls = [
    'rblock',
    isMaintenance && 'rblock--maint',
    !isMaintenance && isLive && 'rblock--live',
    !isMaintenance && !isLive && isMine && 'rblock--mine',
    dimmed && 'rblock--dim',
    highlighted && 'rblock--hit',
    compact && 'rblock--compact',
    onClaim && 'rblock--claim',
  ].filter(Boolean).join(' ');

  const name = isMaintenance ? 'Maintenance' : `${r.firstName} ${r.lastName}`;
  // Une réservation BDE faite par l'admin reste affichée « BDE EPITECH », pas « Toi ».
  const label = isMine && !isBdeReservation(r) ? 'Toi' : name;
  const range = `${fmtTime(r.startMin)} - ${fmtTime(r.startMin + r.durationMin)}`;

  return (
    <div
      className={cls}
      // 1 px de marge en haut et en bas : deux réservations qui se suivent restent distinctes.
      // Créneau en cours : fond = couleur réelle du filament, texte noir ou blanc selon le contraste.
      style={{ top: top + 1, height: Math.max(height - 2, 18), ...(liveColor ? { '--live-bg': liveColor, '--live-fg': readableTextOn(liveColor) } : null) }}
      title={onClaim ? `${r.project} · touche pour t'affecter cette impression` : `${name} · ${range}${r.project ? ` · ${r.project}` : ''}`}
      {...(onClaim ? {
        role: 'button',
        tabIndex: 0,
        'aria-label': `Impression non assignée, ${range}. S'affecter cette impression`,
        onClick: onClaim,
        onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClaim(); } },
      } : null)}
    >
      {compact ? (
        <>
          <span className="rblock__name">
            {label} · <span className="tnum">{range}</span>
          </span>
        </>
      ) : (
        <>
          <div className="rblock__top">
            <span className="rblock__name">{label === 'Toi' ? `${name} (toi)` : name}</span>
            <span className="rblock__dur">{fmtDuration(r.durationMin)}</span>
          </div>
          <div className="rblock__time">
            {range}
            {isLive && <span className="rblock__live">{onClaim ? 'à affecter' : 'en cours'}</span>}
          </div>
        </>
      )}
      {isMine && onCancel && (
        <button
          type="button"
          className="rblock__cancel"
          onClick={(e) => { e.stopPropagation(); onCancel(r.id); }}
          aria-label={`Annuler ma réservation de ${range}`}
          title="Annuler ma réservation"
        >
          <Icon name="close" size={12} />
        </button>
      )}
    </div>
  );
}
