import React from 'react';
import { fmtDuration, fmtTime, fmtTimeRound, getNextSlotOffset } from '../../lib/time.js';
import { Icon } from '../../components/Icon.jsx';

export function Timeline({ hours, pixelsPerHour, slotSize, items, me, dark, density, searchQuery, onSlotClick, onItemCancel, activeFilamentColor }) {
  const TIMELINE_HEIGHT = hours * pixelsPerHour;
  const slotsPerHour = 60 / slotSize;
  const slotHeight = pixelsPerHour / slotsPerHour;
  const slotOffset = getNextSlotOffset(slotSize);
  const totalSlots = Math.max(0, Math.floor((hours * 60 - slotOffset) / slotSize));

  const subText = dark ? 'rgba(255,255,255,0.45)' : 'rgba(29,29,31,0.45)';
  const slotLine = dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.035)';
  const hourLine = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const slotHover = dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.025)';

  return (
    <div style={{ display: 'flex', position: 'relative' }}>
      {/* Hour ruler */}
      <div style={{ width: 38, position: 'relative', flexShrink: 0, paddingTop: 0 }}>
        {Array.from({ length: hours + 1 }).map((_, i) => {
          const min = i * 60;
          if (i === hours) return null;
          return (
            <div key={i} style={{
              position: 'absolute', top: i * pixelsPerHour, left: 0, right: 0,
              fontSize: 10, color: subText, paddingLeft: 10, fontVariantNumeric: 'tabular-nums',
              transform: 'translateY(-4px)',
            }}>
              {fmtTimeRound(min)}
            </div>
          );
        })}
      </div>

      {/* Lanes */}
      <div style={{ position: 'relative', width: '100%', height: `${TIMELINE_HEIGHT}px`, marginRight: 12 }}>
        {/* Hour grid lines */}
        {Array.from({ length: hours + 1 }).map((_, i) => (
          <div key={`h-${i}`} style={{
            position: 'absolute', top: `${i * pixelsPerHour}px`, left: 0, right: 0,
            height: 0.5, background: hourLine,
          }} />
        ))}
        {/* Slot dividers */}
        {Array.from({ length: totalSlots }).map((_, i) => i % slotsPerHour === 0 ? null : (
          <div key={`s-${i}`} style={{
            position: 'absolute', top: `${i * slotHeight}px`, left: 0, right: 0,
            height: 0.5, background: slotLine,
          }} />
        ))}

        {/* Now line */}
        <div style={{
          position: 'absolute', top: 0, left: -4, right: 0,
          display: 'flex', alignItems: 'center', zIndex: 3, pointerEvents: 'none',
        }}>
          <div style={{
            width: 7, height: 7, borderRadius: '50%',
            background: 'oklch(0.65 0.22 25)',
            boxShadow: '0 0 0 3px color-mix(in oklch, oklch(0.65 0.22 25) 20%, transparent)',
          }} />
          <div style={{ flex: 1, height: 1.5, background: 'oklch(0.65 0.22 25)', opacity: 0.7 }} />
        </div>

        {/* Empty-slot click overlays */}
        {Array.from({ length: totalSlots }).map((_, i) => {
          const slotStart = slotOffset + i * slotSize;
          const slotEnd = slotStart + slotSize;
          const occupied = items.some(r => slotStart < r.startMin + r.durationMin && slotEnd > r.startMin);
          if (occupied) return null;
          return (
            <div
              key={`slot-${i}`}
              onClick={() => onSlotClick(slotStart)}
              style={{
                position: 'absolute',
                top: `${i * slotHeight}px`, left: 0, right: 0, height: `${slotHeight}px`,
                cursor: 'pointer',
                transition: 'background 0.12s ease',
              }}
              onMouseEnter={e => (e.currentTarget.style.background = slotHover)}
              onMouseLeave={e => (e.currentTarget.style.background = '')}
              title={`Réserver à ${fmtTime(slotStart)}`}
            />
          );
        })}

        {/* Reservations */}
        {items.map(r => {
          const visStart = Math.max(0, r.startMin);
          const visEnd = Math.min(hours * 60, r.startMin + r.durationMin);
          const top = `${(visStart / 60) * pixelsPerHour}px`;
          const height = `${((visEnd - visStart) / 60) * pixelsPerHour}px`;
          const isMine = r.login === me.login;
          const isLive = r.startMin <= 0 && r.startMin + r.durationMin > 0;
          const matchesSearch = searchQuery && (
            r.firstName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            r.lastName.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (r.firstName + ' ' + r.lastName).toLowerCase().includes(searchQuery.toLowerCase())
          );
          const dimmed = searchQuery && !matchesSearch;

          return (
            <ReservationBlock
              key={r.id}
              r={r}
              top={top}
              height={height}
              isMine={isMine}
              isLive={isLive}
              dark={dark}
              dimmed={dimmed}
              highlighted={matchesSearch}
              density={density}
              onCancel={isMine ? onItemCancel : undefined}
              liveFilamentColor={isLive ? activeFilamentColor : null}
            />
          );
        })}
      </div>
    </div>
  );
}

function ReservationBlock({ r, top, height, isMine, isLive, dark, dimmed, highlighted, density, onCancel, liveFilamentColor }) {
  const [hover, setHover] = React.useState(false);
  const compact = density === 'compact' || height < 36;

  const isMaintenance = r.isMaintenance === true;
  // Maintenance → orange ; créneau actuel → filament ; futurs → neutre
  const accentColor = isMaintenance
    ? 'hsl(22, 72%, 58%)'
    : isLive && liveFilamentColor ? liveFilamentColor : null;
  const neutralFg   = dark ? 'rgba(255,255,255,0.75)' : 'rgba(0,0,0,0.72)';
  const neutralSub  = dark ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.42)';
  const neutralBg   = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)';
  const neutralBdr  = dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.15)';

  const bg = accentColor
    ? `color-mix(in srgb, ${accentColor} 18%, ${dark ? '#1a1a1a' : '#fff'})`
    : neutralBg;
  const leftBorder  = accentColor ?? neutralBdr;
  const timeColor   = accentColor ?? neutralFg;
  const nameColor   = accentColor
    ? (dark ? 'rgba(255,255,255,0.6)' : 'rgba(0,0,0,0.55)')
    : neutralSub;

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        position: 'absolute',
        top, left: 4, right: 4,
        height: `calc(max(${height}, 18px))`,
        background: bg,
        border: `0.5px solid ${highlighted ? 'oklch(0.6 0.2 50)' : (accentColor ? `color-mix(in srgb, ${accentColor} 35%, transparent)` : neutralBdr)}`,
        borderLeft: `3px solid ${leftBorder}`,
        borderRadius: 8,
        padding: compact ? '2px 7px' : '5px 8px',
        overflow: 'hidden',
        cursor: 'default',
        zIndex: hover ? 5 : 2,
        opacity: dimmed ? 0.25 : 1,
        boxShadow: highlighted
          ? '0 0 0 2px color-mix(in oklch, oklch(0.6 0.2 50) 30%, transparent)'
          : hover ? '0 4px 14px rgba(0,0,0,0.10)' : 'none',
        transition: 'opacity 0.15s, box-shadow 0.15s, z-index 0s',
        display: 'flex',
        flexDirection: 'column',
        gap: compact ? 1 : 3,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 4, alignItems: 'baseline' }}>
        <span style={{
          fontWeight: 600, letterSpacing: '0.005em',
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          minWidth: 0,
          fontSize: compact ? 9.5 : 10,
          color: nameColor,
        }}>
          {r.firstName} {r.lastName}
        </span>
        {!compact && (
          <span style={{ fontSize: 9, color: nameColor, fontVariantNumeric: 'tabular-nums', flexShrink: 0 }}>
            {fmtDuration(r.durationMin)}
          </span>
        )}
      </div>
      {!compact && (
        <div style={{
          fontSize: 14, fontVariantNumeric: 'tabular-nums', fontWeight: 600,
          whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          color: timeColor,
        }}>
          {fmtTime(r.startMin)}–{fmtTime(r.startMin + r.durationMin)}
          {isLive && <span style={{ marginLeft: 6, color: accentColor ?? 'oklch(0.55 0.18 25)', fontWeight: 700 }}>● en cours</span>}
        </div>
      )}
      {isMine && hover && onCancel && (
        <button
          onClick={(e) => { e.stopPropagation(); onCancel(r.id); }}
          style={{
            position: 'absolute', top: 4, right: 4,
            width: 20, height: 20, borderRadius: 5,
            border: 'none', background: 'rgba(0,0,0,0.08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer', color: timeColor,
          }}
          title="Annuler ma réservation"
        >
          <Icon name="close" size={12} />
        </button>
      )}
    </div>
  );
}
