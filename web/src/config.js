// Réglages globaux de l'application.

/** Nombre max de réservations par étudiant sur 24h, toutes imprimantes confondues. */
export const RESERVATION_LIMIT_24H = 5;

export const ROUTES = {
  home: '/',
  camera: '/camera',
  kiosk: '/kiosk',
};

/** Mode kiosque (écran d'affichage) : `/kiosk` (l'ancien `?kiosk=1` marche encore). */
export const IS_KIOSK =
  window.location.pathname.replace(/\/$/, '') === ROUTES.kiosk ||
  new URLSearchParams(window.location.search).get('kiosk') === '1';

/** Réglages d'affichage du planning. */
export const DISPLAY = {
  dark: false,
  density: 'regular', // 'compact' | 'regular' | 'comfy'
  slotSize: 30,       // granularité des créneaux, en minutes
  hourSpan: 24,       // heures visibles sur la timeline
};
