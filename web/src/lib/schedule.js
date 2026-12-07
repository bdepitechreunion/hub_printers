// Calcul de statut et de disponibilité à partir des réservations.
import { dateToMin, elapsedMin } from './time.js';
import { isPrintingState, isTelemetryFresh, normalizeRemainingMinutes } from './telemetry.js';

// ── Status computation ─────────────────────────────────────────────────────
// States: 'printing' | 'soon_available' | 'soon_unavailable' | 'available'

const SOON_MIN = 30;

export function computePrinterStatus(reservations, printerId) {
  const nowMin = elapsedMin();
  const currentJob = findActiveReservation(reservations, printerId, nowMin);

  if (currentJob) {
    // There is a reservation covering the current time. Do not claim the printer is
    // "printing" just because a slot exists - telemetry controls that. Show
    // a dedicated 'reserved' state so the UI displays "Réservé" when idle but
    // booked. Progress is unknown until telemetry reports activity.
    const etaMin = currentJob.startMin + currentJob.durationMin - nowMin;
    return {
      state: 'reserved',
      etaMin,
      progress: 0,
    };
  }

  const nextJob = reservations
    .filter(r => r.printerId === printerId && r.startMin > nowMin)
    .sort((a, b) => a.startMin - b.startMin)[0];

  if (nextJob && nextJob.startMin - nowMin <= SOON_MIN) {
    return { state: 'soon_unavailable', nextStartMin: nextJob.startMin - nowMin };
  }

  return { state: 'available' };
}

export function findNextAvailable(reservations, printerId, durationMin, slotSize = 30, fromMin = 0, baseOffset = 0) {
  const sorted = reservations
    .filter(r => r.printerId === printerId && r.startMin + r.durationMin > fromMin)
    .sort((a, b) => a.startMin - b.startMin);
  let cursor = Math.max(fromMin, 0);
  const normalizedBaseOffset = ((baseOffset % slotSize) + slotSize) % slotSize;
  if (cursor < normalizedBaseOffset) {
    cursor = normalizedBaseOffset;
  } else {
    cursor = normalizedBaseOffset + Math.ceil((cursor - normalizedBaseOffset) / slotSize) * slotSize;
  }
  for (const r of sorted) {
    if (cursor + durationMin <= r.startMin) return cursor;
    const afterReservation = Math.max(cursor, r.startMin + r.durationMin);
    if (afterReservation < normalizedBaseOffset) {
      cursor = normalizedBaseOffset;
    } else {
      cursor = normalizedBaseOffset + Math.ceil((afterReservation - normalizedBaseOffset) / slotSize) * slotSize;
    }
  }
  return cursor;
}

/** Réservation couvrant l'instant `atMin` sur une imprimante, s'il y en a une. */
export function findActiveReservation(reservations, printerId, atMin) {
  return reservations.find(r =>
    r.printerId === printerId &&
    r.startMin <= atMin &&
    r.startMin + r.durationMin > atMin
  );
}

/**
 * Créneaux synthétiques « impression non assignée » : une imprimante imprime
 * réellement (télémétrie fraîche) sans réservation active à cet instant.
 */
export function buildLivePrintSlots(printers, telemetryMap, reservations, nowMin) {
  const list = [];
  for (const p of printers) {
    const tel = telemetryMap[p.id];
    if (!tel || !isPrintingState(tel.state) || !isTelemetryFresh(tel)) continue;
    if (findActiveReservation(reservations, p.id, nowMin)) continue;
    list.push({
      id: `auto-live-${p.id}`,
      printerId: p.id,
      login: '',
      firstName: 'Impression',
      lastName: 'non assignée',
      project: tel.current_file || 'Impression en cours',
      startMin: Math.floor(nowMin),
      durationMin: Math.max(5, Math.ceil(normalizeRemainingMinutes(tel))),
      isUnassigned: true,
    });
  }
  return list;
}

/** Créneaux synthétiques pour les maintenances avec date de retour. */
export function buildMaintenanceSlots(printers, maintenanceMap, nowMin) {
  const list = [];
  for (const p of printers) {
    const maint = maintenanceMap[p.id];
    if (!maint?.return_at) continue;
    const returnMin = dateToMin(maint.return_at);
    if (returnMin <= nowMin) continue;
    list.push({
      id: `maint-${p.id}`,
      printerId: p.id,
      login: '__maintenance__',
      firstName: 'Maintenance',
      lastName: '',
      project: maint.message || 'En maintenance',
      startMin: Math.floor(nowMin),
      durationMin: Math.ceil(returnMin - nowMin),
      isMaintenance: true,
    });
  }
  return list;
}
