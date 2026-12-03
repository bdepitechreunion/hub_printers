// Helpers de couleur pour les filaments (hex venant de l'AMS).
// Garantit qu'une couleur hex est lisible sur fond sombre (#131313).
// Les couleurs trop sombres (noir, bleu nuit, vert foncé…) sont remontées à L=62%.
export function safeFilamentColor(hex) {
  if (!hex || hex.length < 7) return null;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (l > 0.38) return hex;
  if (max === min) return 'rgba(255,255,255,0.75)'; // noir/gris très foncé → gris clair
  const d = max - min;
  const s = d / (l < 0.5 ? max + min : 2 - max - min);
  let h = 0;
  if (max === r)      h = ((g - b) / d % 6) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else                h = ((r - g) / d + 4) * 60;
  if (h < 0) h += 360;
  return `hsl(${Math.round(h)}, ${Math.round(s * 100)}%, 62%)`;
}

// Bordure de pastille adaptée à la luminosité de la couleur.
export function swatchBorder(hex, {
  onLight = '2px solid rgba(0,0,0,0.35)',
  onDark = '2px solid rgba(255,255,255,0.18)',
} = {}) {
  const r = parseInt(hex.slice(1, 3), 16) || 0;
  const g = parseInt(hex.slice(3, 5), 16) || 0;
  const b = parseInt(hex.slice(5, 7), 16) || 0;
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 160 ? onLight : onDark;
}

// Couleur de texte lisible (noir ou blanc) sur un fond hex, d'après sa luminance relative (WCAG).
export function readableTextOn(hex) {
  if (!hex || !/^#[0-9a-f]{6}/i.test(hex)) return '#FFFFFF';
  const lin = (c) => { const v = parseInt(c, 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin(hex.slice(1, 3)) + 0.7152 * lin(hex.slice(3, 5)) + 0.0722 * lin(hex.slice(5, 7));
  return L > 0.179 ? '#181818' : '#FFFFFF';
}
