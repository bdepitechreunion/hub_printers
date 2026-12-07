import React from 'react';
import { loadReservations, subscribeToReservations } from '../api/reservations.js';
import { rebaseNow } from '../lib/time.js';
import { useLatestOnly } from './useLatestOnly.js';

/**
 * Réservations + realtime. `wsStatus` reflète l'état du canal
 * ('connecting' | 'connected' | 'error'). `pollMs` ajoute un rechargement
 * périodique depuis la DB (utilisé par le kiosque).
 */
export function useReservations({ pollMs = null } = {}) {
  const [reservations, setReservations] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [wsStatus, setWsStatus] = React.useState('connecting');

  const applyReservations = useLatestOnly(setReservations);
  const reload = React.useCallback(() => applyReservations(loadReservations()), [applyReservations]);

  React.useEffect(() => {
    reload().then(() => setLoading(false));
    const channel = subscribeToReservations(reload, (status) => {
      if (status === 'SUBSCRIBED') {
        setWsStatus('connected');
        reload();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        setWsStatus('error');
      } else {
        setWsStatus('connecting');
      }
    });
    return () => channel.unsubscribe();
  }, [reload]);

  // Toutes les 30 s : « maintenant » est recalé sur l'heure réelle et les
  // réservations décalées d'autant, pour que la frise, le créneau en cours et
  // les impressions non assignées restent justes sans recharger la page.
  React.useEffect(() => {
    const id = setInterval(() => {
      const delta = rebaseNow();
      setReservations(list => delta ? list.map(r => ({ ...r, startMin: r.startMin - delta })) : [...list]);
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  React.useEffect(() => {
    if (!pollMs) return;
    const id = setInterval(reload, pollMs);
    return () => clearInterval(id);
  }, [pollMs, reload]);

  return { reservations, setReservations, loading, wsStatus, reload };
}
