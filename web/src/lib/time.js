// Horloge de référence et formatage.
// Toutes les durées de l'app sont exprimées en minutes relatives à NOW_FIXED.
// NOW_FIXED est recalé régulièrement (rebaseNow) pour que « maintenant » reste
// vrai sans recharger la page ; les modules l'importent en liaison vivante.
const MS_PER_MIN = 60_000;
export let NOW_FIXED = new Date();

let clockHolds = 0;

/** Bloque le recalage tant qu'un formulaire manipule des minutes (créneau choisi…). */
export function holdClock() {
  clockHolds += 1;
  let released = false;
  return () => { if (!released) { released = true; clockHolds -= 1; } };
}

/**
 * Recale NOW_FIXED sur l'heure actuelle. Renvoie le décalage en minutes à
 * retrancher des `startMin` déjà calculés (0 si le recalage est bloqué).
 */
export function rebaseNow() {
  if (clockHolds > 0) return 0;
  const now = new Date();
  const delta = (now.getTime() - NOW_FIXED.getTime()) / MS_PER_MIN;
  NOW_FIXED = now;
  return delta;
}

/** Minutes écoulées depuis NOW_FIXED (se met à jour à chaque appel). */
export function elapsedMin() {
  return (Date.now() - NOW_FIXED.getTime()) / MS_PER_MIN;
}

/** Convertit une date absolue en minutes relatives à NOW_FIXED. */
export function dateToMin(date) {
  return (new Date(date).getTime() - NOW_FIXED.getTime()) / MS_PER_MIN;
}

export function getNextSlotOffset(slotSize = 30) {
  const minutesNow = NOW_FIXED.getHours() * 60 + NOW_FIXED.getMinutes();
  return (slotSize - (minutesNow % slotSize)) % slotSize;
}

export function minToDate(min) {
  return new Date(NOW_FIXED.getTime() + min * MS_PER_MIN);
}

export function fmtTime(min) {
  const d = minToDate(min);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// Arrondi à la dizaine inférieure (47→40, 56→50)
export function fmtTimeRound(min) {
  const d = minToDate(min);
  const total = d.getHours() * 60 + d.getMinutes();
  const floored = Math.floor(total / 10) * 10;
  return `${String(Math.floor(floored / 60) % 24).padStart(2, '0')}:${String(floored % 60).padStart(2, '0')}`;
}

export function fmtDuration(min) {
  if (min == null || isNaN(min) || min < 0) return '-';
  const h = Math.floor(min / 60);
  const m = min % 60;
  if (h && m) return `${h}h${String(m).padStart(2, '0')}`;
  if (h) return `${h}h`;
  return `${m}min`;
}

export function fmtDayLabel(min) {
  const d = minToDate(min);
  const today = NOW_FIXED;
  const tomorrow  = new Date(today); tomorrow.setDate(today.getDate() + 1);
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString())     return "aujourd'hui";
  if (d.toDateString() === tomorrow.toDateString())  return 'demain';
  if (d.toDateString() === yesterday.toDateString()) return 'hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}

export function fmtRelativeFuture(min) {
  if (min == null || isNaN(min)) return '-';
  min = Math.round(min * 100) / 100;
  if (min < 1)  return 'maintenant';
  if (min < 60) return `${Math.round(min)}min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, '0')}`;
}
