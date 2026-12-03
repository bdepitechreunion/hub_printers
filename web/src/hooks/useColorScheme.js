import React from 'react';

const STORAGE_KEY = 'tek3d-theme';
const THEME_COLORS = { light: '#F5F4FA', dark: '#0C0B16' };

function readPref() {
  try { return localStorage.getItem(STORAGE_KEY) || 'auto'; } catch { return 'auto'; }
}

/** Applique un thème ('auto' | 'light' | 'dark') sur <html> et la barre système. */
export function applyColorScheme(pref) {
  const root = document.documentElement;
  if (pref === 'light' || pref === 'dark') root.dataset.theme = pref;
  else delete root.dataset.theme;
  document.querySelectorAll('meta[name="theme-color"]').forEach(meta => {
    const media = meta.getAttribute('media') || '';
    const natural = media.includes('dark') ? THEME_COLORS.dark : THEME_COLORS.light;
    meta.setAttribute('content', pref === 'auto' ? natural : THEME_COLORS[pref]);
  });
}

/** Préférence de thème de l'utilisateur, mémorisée sur l'appareil. */
export function useColorScheme() {
  const [pref, setPref] = React.useState(readPref);

  React.useEffect(() => {
    applyColorScheme(pref);
    try { localStorage.setItem(STORAGE_KEY, pref); } catch { /* stockage indisponible */ }
  }, [pref]);

  return [pref, setPref];
}
