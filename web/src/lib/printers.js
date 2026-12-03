// Parc d'imprimantes et helpers de couleur associés.
import printersConfig from '../../../printers.json';

// Source unique partagée avec le bridge : /printers.json (racine du dépôt).
// (le champ `serial` ne sert qu'au bridge ; il n'a rien de secret).
export const PRINTERS = printersConfig;

export function printerColor(hue, l = 0.55, c = 0.13) {
  return `oklch(${l} ${c} ${hue})`;
}

export function printerById(id) {
  return PRINTERS.find(p => p.id === id);
}
