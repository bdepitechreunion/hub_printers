export function Avatar({ first, last, size = 28, hue }) {
  const init = (first[0] || '') + (last[0] || '');
  const h = hue ?? ((first.charCodeAt(0) * 31 + last.charCodeAt(0) * 17) % 360);
  return (
    <div
      style={{
        width: size, height: size, borderRadius: '50%',
        background: `oklch(0.94 0.03 ${h})`,
        color: `oklch(0.4 0.1 ${h})`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: size * 0.4, fontWeight: 600, letterSpacing: '0.02em',
        flexShrink: 0,
        border: `0.5px solid oklch(0.85 0.05 ${h})`,
      }}
    >
      {init.toUpperCase()}
    </div>
  );
}
