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
  density: 'regular', // 'compact' | 'regular' | 'comfy'
  slotSize: 30,       // granularité des créneaux, en minutes
  hourSpan: 24,       // heures visibles sur la timeline
};

/**
 * Clé publique VAPID des notifications push (publique par conception).
 * La clé privée correspondante est dans .env (VAPID_PRIVATE_KEY), côté bridge.
 */
export const PUSH_PUBLIC_KEY = 'BA7lWb9ANRGL0ZCk9CV3rdG7mNNhzeynknG67MEc1uCP8wd-1Ciu6CZ_8_9cKlIWtlna3Y98DqzM5HM5G69VJdg';
