import React from 'react';
import { printerById } from '../lib/printers.js';
import { NOW_FIXED, fmtTime } from '../lib/time.js';

const REMINDER_BEFORE_MS = 10 * 60_000;

/** Notification navigateur 10 min avant chacun de mes créneaux, quand l'app est ouverte. */
export function useReservationReminders(me, reservations) {
  React.useEffect(() => {
    if (!me || !('Notification' in window)) return;

    // La permission se demande depuis le réglage « Notifications » (geste de l'utilisateur).
    const now = Date.now();
    const timers = reservations
      .filter(r => r.login === me.login)
      .map(r => {
        const msUntilNotif = NOW_FIXED.getTime() + r.startMin * 60_000 - now - REMINDER_BEFORE_MS;
        if (msUntilNotif <= 0) return null;
        return setTimeout(() => {
          if (Notification.permission !== 'granted') return;
          const printer = printerById(r.printerId);
          // Même tag que le rappel push du bridge : les deux se remplacent au lieu de s'empiler.
          new Notification('Ton créneau commence dans 10 min', {
            body: `${printer.name} · ${fmtTime(r.startMin)} · ${r.project}`,
            icon: '/icon-192.png',
            tag: `reminder-${r.id}`,
          });
        }, msUntilNotif);
      })
      .filter(Boolean);

    return () => timers.forEach(clearTimeout);
  }, [me, reservations]);
}
