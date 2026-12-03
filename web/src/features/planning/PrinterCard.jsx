import React from 'react';
import { addPrinterNote, deletePrinterNote, loadPrinterNotes } from '../../api/printers.js';
import { swatchBorder } from '../../lib/colors.js';
import { printerColor } from '../../lib/printers.js';
import { findNextAvailable } from '../../lib/schedule.js';
import { parseActiveFilamentColor } from '../../lib/telemetry.js';
import { NOW_FIXED, fmtRelativeFuture, fmtTime, getNextSlotOffset } from '../../lib/time.js';
import { theme } from '../../lib/theme.js';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { StatePill } from '../../components/StatePill.jsx';
import { Timeline } from './Timeline.jsx';

export function PrinterCard({ printer, status, reservations, allReservations, me, onSlotClick, onReserve, onCancel, slotSize, density, dark, searchQuery, hourSpan = 24, maintenance = null, telemetry = null }) {
  const HOURS = hourSpan;
  const PIXELS_PER_HOUR = density === 'compact' ? 36 : density === 'comfy' ? 64 : 48;
  const slotOffset = getNextSlotOffset(slotSize);

  const [notes, setNotes] = React.useState([]);
  const [noteInput, setNoteInput] = React.useState('');
  const [showNoteInput, setShowNoteInput] = React.useState(false);
  const [noteLoading, setNoteLoading] = React.useState(false);

  React.useEffect(() => {
    loadPrinterNotes(printer.id).then(setNotes);
  }, [printer.id]);

  const filamentColors = React.useMemo(() => {
    if (!telemetry?.ams_colors) return [];
    try {
      const parsed = JSON.parse(telemetry.ams_colors);
      const colors = Array.isArray(parsed) ? parsed : parsed?.colors;
      if (!Array.isArray(colors)) return [];
      return colors.map((hex, i) => ({ id: `ams-${i}`, hex_color: hex }));
    } catch { return []; }
  }, [telemetry?.ams_colors]);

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

  const items = reservations
    .filter(r => r.printerId === printer.id)
    .filter(r => r.startMin + r.durationMin > 0 && r.startMin < HOURS * 60)
    .sort((a, b) => a.startMin - b.startMin);

  const nextStart = findNextAvailable(allReservations, printer.id, slotSize, slotSize, slotOffset, slotOffset);
  const elapsedMin = (Date.now() - NOW_FIXED.getTime()) / 60_000;
  const currentJob = items.find(r => r.startMin <= elapsedMin && r.startMin + r.durationMin > elapsedMin);

  const cardBg = dark ? 'rgba(255,255,255,0.04)' : '#ffffff';
  const border = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const subText = theme(dark).sub;
  const fgText = theme(dark).fg;

  const PrinterDot = () => (
    <span style={{
      width: 8, height: 8, borderRadius: 2,
      background: printerColor(printer.hue),
      flexShrink: 0,
    }} />
  );

  return (
    <div style={{
      background: cardBg,
      border: `0.5px solid ${border}`,
      borderRadius: 16,
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      minWidth: 0,
    }}>
      {/* Header */}
      <div style={{ padding: density === 'compact' ? '12px 14px' : '16px 18px', borderBottom: `0.5px solid ${border}` }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <PrinterDot />
            <span style={{ fontWeight: 600, fontSize: density === 'compact' ? 14 : 15, letterSpacing: '0.01em', color: fgText, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {printer.name}
            </span>
          </div>
          <StatePill state={maintenance ? 'maintenance' : status.state} compact />
        </div>
        <div style={{ fontSize: 11.5, color: subText, marginBottom: 10 }}>
          {printer.model}
        </div>

        {/* Maintenance banner */}
        {maintenance && (
          <div style={{
            margin: '0 -18px', padding: '10px 18px',
            background: dark ? 'rgba(180,60,30,0.15)' : 'oklch(0.96 0.04 25)',
            borderTop: `0.5px solid ${dark ? 'rgba(180,60,30,0.3)' : 'oklch(0.88 0.06 25)'}`,
            borderBottom: `0.5px solid ${dark ? 'rgba(180,60,30,0.3)' : 'oklch(0.88 0.06 25)'}`,
            marginBottom: 10,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 600, color: dark ? 'oklch(0.75 0.18 25)' : 'oklch(0.4 0.18 25)', marginBottom: 3 }}>
              <Icon name="wrench" size={12} />
              En maintenance
            </div>
            <div style={{ fontSize: 11, color: dark ? 'oklch(0.65 0.14 25)' : 'oklch(0.45 0.14 25)', lineHeight: 1.4 }}>
              {maintenance.message}
            </div>
            {maintenance.return_at && (
              <div style={{ fontSize: 10.5, color: dark ? 'rgba(255,255,255,0.4)' : 'oklch(0.55 0.1 25)', marginTop: 3 }}>
                Retour estimé {new Date(maintenance.return_at).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}
              </div>
            )}
          </div>
        )}

        {!maintenance && (status.state === 'printing' || status.state === 'soon_available') && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ position: 'relative', width: 56, height: 56, flexShrink: 0 }}>
              <svg viewBox="0 0 56 56" width="56" height="56" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="28" cy="28" r="22" fill="none" stroke={dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'} strokeWidth="6" />
                <circle
                  cx="28" cy="28" r="22" fill="none"
                  stroke={printerColor(printer.hue)} strokeWidth="6" strokeLinecap="round"
                  strokeDasharray={`${2 * Math.PI * 22 * Math.max(0, Math.min(1, status.progress || 0))} ${2 * Math.PI * 22}`}
                />
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700, color: fgText, fontVariantNumeric: 'tabular-nums' }}>
                {Math.round((status.progress || 0) * 100)}%
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, color: subText, fontVariantNumeric: 'tabular-nums' }}>fin {fmtRelativeFuture(status.etaMin)}</div>
            </div>
          </div>
        )}
        {!maintenance && status.state === 'paused' && (
          <div style={{ fontSize: 11.5, color: 'oklch(0.45 0.12 220)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="clock" size={12} />
            En pause
          </div>
        )}
        {!maintenance && status.state === 'error' && (
          <div style={{ fontSize: 11.5, color: 'oklch(0.5 0.18 25)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="wrench" size={12} />
            Erreur détectée{telemetry?.error_code ? ` (${telemetry.error_code})` : ''}
          </div>
        )}
        {!maintenance && status.state === 'offline' && (
          <div style={{ fontSize: 11.5, color: subText, display: 'flex', alignItems: 'center', gap: 5 }}>
            Hors ligne
          </div>
        )}
        {!maintenance && status.state === 'reserved' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Icon name="clock" size={12} />
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: 'oklch(0.45 0.12 220)' }}>Réservé</div>
              {currentJob && (
                <div style={{ fontWeight: 700, fontSize: 12, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {currentJob.firstName} {currentJob.lastName}
                </div>
              )}
              {currentJob && (
                <div style={{ fontSize: 10, color: subText }}>{fmtTime(currentJob.startMin)}–{fmtTime(currentJob.startMin + currentJob.durationMin)}</div>
              )}
            </div>
          </div>
        )}
        {!maintenance && status.state === 'available' && (
          <div style={{ fontSize: 11.5, color: 'oklch(0.5 0.13 145)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="check" size={12} />
            Prête à imprimer
          </div>
        )}
        {!maintenance && status.state === 'soon_unavailable' && (
          <div style={{ fontSize: 11.5, color: 'oklch(0.5 0.14 80)', display: 'flex', alignItems: 'center', gap: 5 }}>
            <Icon name="clock" size={12} />
            Impression {fmtRelativeFuture(status.nextStartMin)}
          </div>
        )}

        {/* Telemetry chips: temp, layers, speed */}
        {telemetry && !maintenance && (telemetry.nozzle_temp != null || telemetry.layer_current != null || telemetry.error_code) && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 7 }}>
            {telemetry.nozzle_temp != null && (
              <TelChip dark={dark}>
                <Icon name="thermometer" size={10} />
                {telemetry.nozzle_temp}°{telemetry.bed_temp != null ? `·${telemetry.bed_temp}°` : ''}
              </TelChip>
            )}
            {telemetry.layer_current != null && telemetry.layer_total != null && (
              <TelChip dark={dark}>
                {telemetry.layer_current}/{telemetry.layer_total} couches
              </TelChip>
            )}
            {telemetry.speed_level && (status.state === 'printing' || status.state === 'paused') && (
              <TelChip dark={dark}>{telemetry.speed_level}</TelChip>
            )}
            {telemetry.error_code != null && status.state === 'error' && (
              <TelChip dark={dark} error>Code {telemetry.error_code}</TelChip>
            )}
          </div>
        )}

        {filamentColors.length > 0 && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: `0.5px solid ${border}` }}>
            <div style={{ fontSize: 10, color: subText, marginBottom: 6, fontWeight: 500 }}>Filaments chargés (AMS)</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {filamentColors.map(color => (
                <div key={color.id} title="Couleur chargée sur l'AMS" style={{
                  width: 28, height: 28, borderRadius: 7,
                  background: color.hex_color,
                  border: swatchBorder(color.hex_color, { onLight: '2px solid rgba(0,0,0,0.30)', onDark: '1.5px solid rgba(255,255,255,0.12)' }),
                  boxShadow: `0 2px 6px ${color.hex_color}55`,
                }} />
              ))}
            </div>
          </div>
        )}

        {/* Notes */}
        {(notes.length > 0 || me) && (
          <div style={{ marginTop: 10, paddingTop: 10, borderTop: `0.5px solid ${border}` }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <div style={{ fontSize: 10, color: subText, fontWeight: 500 }}>Notes</div>
              {me && !showNoteInput && (
                <button
                  onClick={() => setShowNoteInput(true)}
                  style={{
                    width: 18, height: 18, borderRadius: 4, border: 'none',
                    background: dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
                    color: subText, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}
                  title="Ajouter une note"
                >
                  <Icon name="plus" size={9} />
                </button>
              )}
            </div>
            {notes.slice(0, 2).map(note => (
              <div key={note.id} style={{
                fontSize: 11, padding: '5px 8px', borderRadius: 6, marginBottom: 4,
                background: dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)',
                border: `0.5px solid ${border}`,
                position: 'relative',
              }}>
                <div style={{
                  color: fgText, lineHeight: 1.4,
                  paddingRight: me && (me.isAdmin || me.login === note.author_login) ? 18 : 0,
                }}>
                  {note.content}
                </div>
                <div style={{ fontSize: 9.5, color: subText, marginTop: 2 }}>
                  {note.author_name}
                </div>
                {me && (me.isAdmin || me.login === note.author_login) && (
                  <button
                    onClick={() => handleDeleteNote(note.id)}
                    style={{
                      position: 'absolute', top: 4, right: 4,
                      width: 16, height: 16, borderRadius: 3, border: 'none',
                      background: 'transparent', color: subText, cursor: 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                    }}
                    title="Supprimer"
                  >
                    <Icon name="close" size={9} />
                  </button>
                )}
              </div>
            ))}
            {notes.length === 0 && !showNoteInput && (
              <div style={{ fontSize: 11, color: subText }}>Aucune note</div>
            )}
            {showNoteInput && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <textarea
                  autoFocus
                  value={noteInput}
                  onChange={e => setNoteInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleAddNote(); } if (e.key === 'Escape') { setShowNoteInput(false); setNoteInput(''); } }}
                  placeholder="Ajouter une note…"
                  rows={2}
                  style={{
                    width: '100%', resize: 'none', border: `0.5px solid ${border}`,
                    borderRadius: 6, padding: '5px 7px', fontSize: 11,
                    background: dark ? 'rgba(255,255,255,0.05)' : '#fff',
                    color: fgText, outline: 'none', boxSizing: 'border-box',
                    fontFamily: 'inherit',
                  }}
                />
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    onClick={handleAddNote}
                    disabled={noteLoading || !noteInput.trim()}
                    style={{
                      flex: 1, height: 24, borderRadius: 5, border: 'none',
                      background: printerColor(printer.hue), color: '#fff',
                      fontSize: 10.5, fontWeight: 600, cursor: 'pointer',
                      opacity: noteLoading || !noteInput.trim() ? 0.5 : 1,
                    }}
                  >
                    {noteLoading ? '…' : 'Publier'}
                  </button>
                  <button
                    onClick={() => { setShowNoteInput(false); setNoteInput(''); }}
                    style={{
                      height: 24, padding: '0 8px', borderRadius: 5, border: 'none',
                      background: dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)',
                      color: subText, fontSize: 10.5, cursor: 'pointer',
                    }}
                  >
                    Annuler
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reserve CTA */}
      <div style={{ padding: density === 'compact' ? '10px 14px' : '12px 18px', borderBottom: `0.5px solid ${border}` }}>
        {maintenance ? (
          <Btn variant="secondary" size="sm" full disabled>
            Imprimante en maintenance
          </Btn>
        ) : (
          <Btn variant="primary" size="sm" full icon="plus" onClick={() => onReserve(printer.id)}>
            Réserver - prochain {fmtTime(nextStart)}
          </Btn>
        )}
      </div>

      {/* Timeline */}
      <div style={{ position: 'relative', padding: '4px 0 8px' }}>
        <Timeline
          hours={HOURS}
          pixelsPerHour={PIXELS_PER_HOUR}
          slotSize={slotSize}
          items={items}
          me={me}
          dark={dark}
          density={density}
          searchQuery={searchQuery}
          onSlotClick={maintenance ? null : ((min) => onSlotClick && onSlotClick(printer.id, min))}
          onItemCancel={onCancel}
          activeFilamentColor={parseActiveFilamentColor(telemetry)}
        />
      </div>
    </div>
  );
}

function TelChip({ dark, error, children }) {
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 3,
      fontSize: 10, fontVariantNumeric: 'tabular-nums',
      padding: '2px 6px', borderRadius: 5,
      background: error
        ? (dark ? 'rgba(220,60,40,0.15)' : 'oklch(0.96 0.04 25)')
        : (dark ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.05)'),
      color: error
        ? (dark ? 'oklch(0.7 0.18 25)' : 'oklch(0.48 0.18 25)')
        : (dark ? 'rgba(255,255,255,0.6)' : 'rgba(29,29,31,0.6)'),
      border: `0.5px solid ${error
        ? (dark ? 'rgba(220,60,40,0.3)' : 'oklch(0.88 0.06 25)')
        : (dark ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)')}`,
    }}>
      {children}
    </span>
  );
}
