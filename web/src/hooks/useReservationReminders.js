import React from 'react';
import { printerById } from '../lib/printers.js';
import { NOW_FIXED, fmtTime } from '../lib/time.js';

const REMINDER_BEFORE_MS = 10 * 60_000;

/** Notification navigateur 10 min avant chacun de mes créneaux. */
export function useReservationReminders(me, reservations) {
  React.useEffect(() => {
    if (!me || !('Notification' in window)) return;

    if (Notification.permission === 'default') Notification.requestPermission();

    const now = Date.now();
    const timers = reservations
      .filter(r => r.login === me.login)
      .map(r => {
        const msUntilNotif = NOW_FIXED.getTime() + r.startMin * 60_000 - now - REMINDER_BEFORE_MS;
        if (msUntilNotif <= 0) return null;
        return setTimeout(() => {
          if (Notification.permission !== 'granted') return;
          const printer = printerById(r.printerId);
          new Notification('TEK3D - Créneau dans 10 min 🖨', {
            body: `${printer.name} · ${r.project} · ${fmtTime(r.startMin)}`,
            icon: '/favicon.ico',
          });
        }, msUntilNotif);
      })
      .filter(Boolean);

    return () => timers.forEach(clearTimeout);
  }, [me, reservations]);
}
