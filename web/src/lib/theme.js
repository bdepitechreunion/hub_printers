// Couleurs de base partagées (texte principal / secondaire) selon le mode.

export function theme(dark) {
  return {
    fg: dark ? '#f5f5f7' : '#1d1d1f',
    sub: dark ? 'rgba(255,255,255,0.55)' : 'rgba(29,29,31,0.55)',
  };
}
