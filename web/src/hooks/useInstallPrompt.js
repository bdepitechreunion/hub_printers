import React from 'react';

// L'événement `beforeinstallprompt` (Chrome, Edge, Android) peut arriver avant
// que React monte : on l'écoute dès le chargement du module.
let deferredPrompt = null;
const listeners = new Set();
const notify = () => listeners.forEach(fn => fn());

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  notify();
});
window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  notify();
});

export function isStandalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

/** 'ios' | 'android' | 'desktop' */
export function detectPlatform() {
  const ua = navigator.userAgent || '';
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  if (/iphone|ipad|ipod/i.test(ua) || iPadOs) return 'ios';
  if (/android/i.test(ua)) return 'android';
  return 'desktop';
}

/** Installation directe quand le navigateur le permet (sinon : tuto manuel). */
export function useInstallPrompt() {
  const [, force] = React.useReducer(x => x + 1, 0);
  React.useEffect(() => {
    listeners.add(force);
    return () => listeners.delete(force);
  }, []);

  const promptInstall = React.useCallback(async () => {
    if (!deferredPrompt) return false;
    const event = deferredPrompt;
    deferredPrompt = null;
    event.prompt();
    const { outcome } = await event.userChoice;
    notify();
    return outcome === 'accepted';
  }, []);

  return { canPrompt: !!deferredPrompt, promptInstall, installed: isStandalone() };
}
