/** Avatar : photo GitHub si disponible, sinon initiales sur une teinte dérivée du nom. */
export function Avatar({ first = '', last = '', size = 28, hue, src }) {
  const init = ((first[0] || '') + (last[0] || '')).toUpperCase() || '?';
  const h = hue ?? (((first.charCodeAt(0) || 0) * 31 + (last.charCodeAt(0) || 0) * 17) % 360);
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), '--h': h }}
      aria-hidden="true"
    >
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : init}
    </span>
  );
}
