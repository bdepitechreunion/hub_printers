import { fmtDuration, fmtTime, fmtTimeRound, getNextSlotOffset } from '../../lib/time.js';
import { Icon } from '../../components/Icon.jsx';

export function Timeline({ hours, pixelsPerHour, slotSize, items, me, density, searchQuery, onSlotClick, onItemCancel, activeFilamentColor }) {
  const TIMELINE_HEIGHT = hours * pixelsPerHour;
  const slotsPerHour = 60 / slotSize;
  const slotHeight = pixelsPerHour / slotsPerHour;
  const slotOffset = getNextSlotOffset(slotSize);
  const totalSlots = Math.max(0, Math.floor((hours * 60 - slotOffset) / slotSize));
  const q = (searchQuery || '').toLowerCase();

  return (
    <div className="tl">
      {/* Graduation horaire */}
      <div className="tl__ruler" style={{ height: TIMELINE_HEIGHT }} aria-hidden="true">
        {Array.from({ length: hours }).map((_, i) => (
          <div key={i} className="tl__hour-label" style={{ top: i * pixelsPerHour }}>
            {fmtTimeRound(i * 60)}
          </div>
        ))}
      </div>

      <div className="tl__lanes" style={{ height: TIMELINE_HEIGHT }}>
        {Array.from({ length: hours + 1 }).map((_, i) => (
          <div key={`h-${i}`} className="tl__line" style={{ top: i * pixelsPerHour }} />
        ))}
        {Array.from({ length: totalSlots }).map((_, i) => (i % slotsPerHour === 0 ? null : (
          <div key={`s-${i}`} className="tl__line tl__line--slot" style={{ top: i * slotHeight }} />
        )))}

        {/* Ligne « maintenant » */}
        <div className="tl__now" aria-hidden="true">
          <span className="tl__now-dot" />
          <span className="tl__now-line" />
        </div>

        {/* Créneaux libres cliquables */}
        {onSlotClick && Array.from({ length: totalSlots }).map((_, i) => {
          const slotStart = slotOffset + i * slotSize;
          const slotEnd = slotStart + slotSize;
          const occupied = items.some(r => slotStart < r.startMin + r.durationMin && slotEnd > r.startMin);
          if (occupied) return null;
          return (
            <button
              key={`slot-${i}`}
              type="button"
              className="tl__slot"
              onClick={() => onSlotClick(slotStart)}
              style={{ top: i * slotHeight, height: slotHeight }}
              aria-label={`Réserver à ${fmtTime(slotStart)}`}
            >
              + {fmtTime(slotStart)}
            </button>
          );
        })}

        {/* Réservations */}
        {items.map(r => {
          const visStart = Math.max(0, r.startMin);
          const visEnd = Math.min(hours * 60, r.startMin + r.durationMin);
          const top = (visStart / 60) * pixelsPerHour;
          const height = ((visEnd - visStart) / 60) * pixelsPerHour;
          const isMine = !!me && r.login === me.login;
          const isLive = r.startMin <= 0 && r.startMin + r.durationMin > 0;
          const fullName = `${r.firstName} ${r.lastName}`.toLowerCase();
          const matchesSearch = !!q && fullName.includes(q);
          return (
            <ReservationBlock
              key={r.id}
              r={r}
              top={top}
              height={height}
              isMine={isMine}
              isLive={isLive}
              dimmed={!!q && !matchesSearch}
              highlighted={matchesSearch}
              compact={density === 'compact' || height < 44}
              onCancel={isMine ? onItemCancel : undefined}
              liveColor={isLive ? activeFilamentColor : null}
            />
          );
        })}
      </div>
    </div>
  );
}

function ReservationBlock({ r, top, height, isMine, isLive, dimmed, highlighted, compact, onCancel, liveColor }) {
  const isMaintenance = r.isMaintenance === true;
  const cls = [
    'rblock',
    isMaintenance && 'rblock--maint',
    !isMaintenance && isLive && 'rblock--live',
    !isMaintenance && !isLive && isMine && 'rblock--mine',
    dimmed && 'rblock--dim',
    highlighted && 'rblock--hit',
    compact && 'rblock--compact',
  ].filter(Boolean).join(' ');

  const name = isMaintenance ? 'Maintenance' : `${r.firstName} ${r.lastName}`;
  const range = `${fmtTime(r.startMin)} - ${fmtTime(r.startMin + r.durationMin)}`;

  return (
    <div
      className={cls}
      style={{ top, height: Math.max(height, 20), ...(liveColor ? { '--live': liveColor } : null) }}
      title={`${name} · ${range}${r.project ? ` · ${r.project}` : ''}`}
    >
      {compact ? (
        <span className="rblock__name">{isMine ? 'Toi' : name} · <span className="tnum">{fmtTime(r.startMin)}</span></span>
      ) : (
        <>
          <div className="rblock__top">
            <span className="rblock__name">{isMine ? `${name} (toi)` : name}</span>
            <span className="rblock__dur">{fmtDuration(r.durationMin)}</span>
          </div>
          <div className="rblock__time">
            {range}
            {isLive && <span className="rblock__live">en cours</span>}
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
