/** Couleurs chargées dans l'AMS (l'imprimante ne transmet que la couleur, pas le nom). */
export function FilamentSwatches({ colors, active = null, size = 22 }) {
  if (!colors?.length) return null;
  return (
    <div className="swatches" role="list" aria-label="Filaments chargés dans l'AMS">
      {colors.map((hex, i) => (
        <span
          key={`${hex}-${i}`}
          role="listitem"
          className={`swatch${i === active ? ' swatch--active' : ''}`}
          title={i === active ? `Filament actif ${hex}` : `Filament ${hex}`}
          style={{ '--swatch': hex, width: size, height: size }}
        />
      ))}
    </div>
  );
}
