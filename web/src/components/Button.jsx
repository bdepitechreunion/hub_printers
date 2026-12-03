import { Icon } from './Icon.jsx';

export function Btn({ variant = 'primary', size = 'md', children, icon, iconRight, onClick, disabled, style, full }) {
  const sizes = {
    sm: { h: 28, px: 10, fs: 12.5, gap: 6, r: 8 },
    md: { h: 36, px: 14, fs: 13.5, gap: 7, r: 10 },
    lg: { h: 44, px: 18, fs: 15,   gap: 8, r: 12 },
  }[size];
  const variants = {
    primary:   { bg: '#1d1d1f', color: '#fff',                      border: '0.5px solid #1d1d1f' },
    secondary: { bg: 'rgba(0,0,0,0.04)', color: '#1d1d1f',          border: '0.5px solid rgba(0,0,0,0.08)' },
    ghost:     { bg: 'transparent', color: '#1d1d1f',               border: '0.5px solid transparent' },
    danger:    { bg: 'oklch(0.96 0.04 25)', color: 'oklch(0.5 0.18 25)', border: '0.5px solid oklch(0.88 0.06 25)' },
  };
  const v = variants[variant];
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        appearance: 'none', cursor: disabled ? 'not-allowed' : 'pointer',
        height: sizes.h, padding: `0 ${sizes.px}px`, gap: sizes.gap,
        borderRadius: sizes.r,
        background: v.bg, color: v.color, border: v.border,
        fontSize: sizes.fs, fontWeight: 500, letterSpacing: '0.005em',
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: full ? '100%' : 'auto',
        transition: 'transform 0.08s ease, opacity 0.15s ease, background 0.15s ease',
        opacity: disabled ? 0.45 : 1,
        ...style,
      }}
      onMouseDown={e => !disabled && (e.currentTarget.style.transform = 'scale(0.97)')}
      onMouseUp={e => (e.currentTarget.style.transform = '')}
      onMouseLeave={e => (e.currentTarget.style.transform = '')}
    >
      {icon && <Icon name={icon} size={sizes.fs + 1} />}
      {children}
      {iconRight && <Icon name={iconRight} size={sizes.fs + 1} />}
    </button>
  );
}
