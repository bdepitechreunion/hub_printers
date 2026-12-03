export function Icon({ name, size = 16, color = 'currentColor', stroke = 1.6, style }) {
  const s = { width: size, height: size, display: 'inline-block', flexShrink: 0, ...style };
  const common = { fill: 'none', stroke: color, strokeWidth: stroke, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (name) {
    case 'search':
      return (<svg viewBox="0 0 24 24" style={s}><circle cx="11" cy="11" r="7" {...common} /><path d="m20 20-3.5-3.5" {...common} /></svg>);
    case 'bell':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2H4.5L6 16Z" {...common} /><path d="M10 20a2 2 0 0 0 4 0" {...common} /></svg>);
    case 'plus':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M12 5v14M5 12h14" {...common} /></svg>);
    case 'close':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M6 6l12 12M18 6 6 18" {...common} /></svg>);
    case 'chevron-right':
      return (<svg viewBox="0 0 24 24" style={s}><path d="m9 6 6 6-6 6" {...common} /></svg>);
    case 'chevron-left':
      return (<svg viewBox="0 0 24 24" style={s}><path d="m15 6-6 6 6 6" {...common} /></svg>);
    case 'chevron-down':
      return (<svg viewBox="0 0 24 24" style={s}><path d="m6 9 6 6 6-6" {...common} /></svg>);
    case 'arrow-right':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M5 12h14M13 6l6 6-6 6" {...common} /></svg>);
    case 'clock':
      return (<svg viewBox="0 0 24 24" style={s}><circle cx="12" cy="12" r="9" {...common} /><path d="M12 7v5l3 2" {...common} /></svg>);
    case 'check':
      return (<svg viewBox="0 0 24 24" style={s}><path d="m5 12 5 5L20 7" {...common} /></svg>);
    case 'trash':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M4 7h16M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12" {...common} /></svg>);
    case 'wrench':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M14.7 6.3a4 4 0 0 0 5 5L21 13l-8 8-2-2-3.5 1L7 16.5 8 13 6 11l8-8 .7 3.3Z" {...common} /></svg>);
    case 'flame':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M12 3s4 4 4 8a4 4 0 0 1-8 0c0-1 .5-2 1-2.5C9 9 8 7 8 5c1.5 1 2.5 2 4-2Z" {...common} /></svg>);
    case 'thermometer':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M14 14V5a2 2 0 1 0-4 0v9a4 4 0 1 0 4 0Z" {...common} /></svg>);
    case 'user':
      return (<svg viewBox="0 0 24 24" style={s}><circle cx="12" cy="8" r="4" {...common} /><path d="M4 21a8 8 0 0 1 16 0" {...common} /></svg>);
    case 'logout':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 8l4 4-4 4M20 12H10" {...common} /></svg>);
    case 'history':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" {...common} /></svg>);
    case 'list':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" {...common} /></svg>);
    case 'grid':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" {...common} /></svg>);
    case 'printer':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M7 9V4h10v5M5 9h14a2 2 0 0 1 2 2v5h-4v4H7v-4H3v-5a2 2 0 0 1 2-2Z" {...common} /></svg>);
    case 'sparkle':
      return (<svg viewBox="0 0 24 24" style={s}><path d="M12 3v6M12 15v6M3 12h6M15 12h6M6 6l4 4M14 14l4 4M18 6l-4 4M10 14l-4 4" {...common} /></svg>);
    default:
      return null;
  }
}
