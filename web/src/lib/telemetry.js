// Interprétation de la télémétrie poussée par le bridge Bambu Lab.
import { safeFilamentColor } from './colors.js';

/** Au-delà de ce délai, la télémétrie est considérée comme périmée. */
const TELEMETRY_STALE_MS = 120_000;

export function isTelemetryFresh(tel) {
  if (!tel?.updated_at) return false;
  return Date.now() - new Date(tel.updated_at).getTime() <= TELEMETRY_STALE_MS;
}

export function isPrintingState(state) {
  return state === 'printing' || state === 'paused';
}

// Fusionne le statut basé sur les réservations avec la télémétrie réelle du bridge
export function mergePrinterStatus(resStatus, tel) {
  if (!tel) return resStatus;
  if (!isTelemetryFresh(tel)) return resStatus;
  if (tel.state === 'printing') return {
    state: 'printing',
    progress: Math.min(1, (tel.progress || 0) / 100),
    etaMin: tel.remaining_min ?? resStatus.etaMin,
    fromTelemetry: true,
  };
  if (tel.state === 'paused')  return { state: 'paused',  fromTelemetry: true };
  if (tel.state === 'error')   return { state: 'error',   fromTelemetry: true };
  if (tel.state === 'offline') return { state: 'offline', fromTelemetry: true };
  return resStatus; // idle → on garde le planning
}

export function normalizeRemainingMinutes(tel) {
  const raw = Number(tel?.remaining_min);
  if (!Number.isFinite(raw)) return 30;  // donnée absente → fallback
  if (raw <= 0) return 0;               // quasi-fini → 0 affiché "maintenant"
  return Math.max(1, Math.round(raw));
}

export function parseActiveFilamentColor(telemetry) {
  const { colors, active } = parseAmsColors(telemetry);
  if (!colors.length) return null;
  return safeFilamentColor(colors[active ?? 0]);
}

// Dernier filament actif connu par imprimante : un relevé sans index actif
// (MQTT incomplet) garde la couleur précédente au lieu de retomber sur la 1re bobine.
const lastActiveByPrinter = new Map();

/** Couleurs AMS brutes + index du filament actif : { colors: string[], active: number|null }. */
export function parseAmsColors(telemetry) {
  if (!telemetry?.ams_colors) return { colors: [], active: null };
  try {
    const parsed = JSON.parse(telemetry.ams_colors);
    const colors = Array.isArray(parsed) ? parsed : parsed?.colors;
    if (!Array.isArray(colors)) return { colors: [], active: null };
    const raw = Array.isArray(parsed) ? null : (parsed?.active ?? null);
    let active = raw != null && raw >= 0 && raw < colors.length ? raw : null;
    const key = telemetry.printer_id;
    const sig = colors.join(',');
    if (key && active != null) lastActiveByPrinter.set(key, { sig, active });
    else if (key && lastActiveByPrinter.get(key)?.sig === sig) active = lastActiveByPrinter.get(key).active;
    return { colors, active };
  } catch { return { colors: [], active: null }; }
}
