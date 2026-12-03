import React from 'react';
import { deletePushSubscription, savePushSubscription } from '../api/push.js';
import { PUSH_PUBLIC_KEY } from '../config.js';
import { detectPlatform, isStandalone } from './useInstallPrompt.js';

const SUPPORTED = typeof window !== 'undefined'
  && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function keyToBytes(base64url) {
  const padded = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(padded), c => c.charCodeAt(0));
}

async function currentSubscription() {
  if (!('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

/** À la déconnexion : l'appareil ne doit plus recevoir les notifications de ce compte. */
export async function unsubscribeThisDevice() {
  try {
    const sub = await currentSubscription();
    if (!sub) return;
    await deletePushSubscription(sub.endpoint);
    await sub.unsubscribe();
  } catch { /* best effort */ }
}

/**
 * Notifications push de l'appareil courant.
 * status : 'unsupported' | 'install' (iPhone : installer l'app d'abord) | 'denied' | 'off' | 'on' | 'busy'
 */
export function usePushNotifications(me) {
  const [status, setStatus] = React.useState('busy');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    let alive = true;
    (async () => {
      if (!me) return;
      if (detectPlatform() === 'ios' && !isStandalone()) { setStatus('install'); return; }
      if (!SUPPORTED) { setStatus('unsupported'); return; }
      // Le service worker n'est enregistré qu'en production (voir main.jsx).
      const reg = await navigator.serviceWorker.getRegistration();
      if (!alive) return;
      if (!reg) { setStatus('unsupported'); return; }
      if (Notification.permission === 'denied') { setStatus('denied'); return; }
      const sub = await reg.pushManager.getSubscription();
      if (!alive) return;
      if (sub && Notification.permission === 'granted') {
        setStatus('on');
        savePushSubscription(sub, me.login); // rafraîchit l'abonnement côté serveur
      } else {
        setStatus('off');
      }
    })().catch(() => alive && setStatus('unsupported'));
    return () => { alive = false; };
  }, [me]);

  const enable = React.useCallback(async () => {
    if (!me) return;
    setError('');
    setStatus('busy');
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { setStatus(permission === 'denied' ? 'denied' : 'off'); return; }
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription()
        || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(PUSH_PUBLIC_KEY) });
      if (await savePushSubscription(sub, me.login)) {
        setStatus('on');
      } else {
        await sub.unsubscribe();
        setError('Impossible d\'enregistrer cet appareil, réessaie plus tard.');
        setStatus('off');
      }
    } catch {
      setError('Ton navigateur a refusé l\'abonnement aux notifications.');
      setStatus('off');
    }
  }, [me]);

  const disable = React.useCallback(async () => {
    setError('');
    setStatus('busy');
    await unsubscribeThisDevice();
    setStatus('off');
  }, []);

  return { status, error, enable, disable };
}
