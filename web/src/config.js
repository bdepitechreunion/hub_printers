// Réglages globaux de l'application.

/** Nombre max de réservations par étudiant sur 24h, toutes imprimantes confondues. */
export const RESERVATION_LIMIT_24H = 5;

export const ROUTES = {
  home: '/',
  camera: '/camera',
};

/** Mode kiosque (écran d'affichage) : `?kiosk=1`. */
export const IS_KIOSK = new URLSearchParams(window.location.search).get('kiosk') === '1';

/** Réglages d'affichage du planning. */
export const DISPLAY = {
  dark: false,
  density: 'regular', // 'compact' | 'regular' | 'comfy'
  slotSize: 30,       // granularité des créneaux, en minutes
  hourSpan: 24,       // heures visibles sur la timeline
};
