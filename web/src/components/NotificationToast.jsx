import React from 'react';
import { Icon } from './Icon.jsx';
import { theme } from '../lib/theme.js';

export function NotificationToast({ notif, onClose, dark }) {
  React.useEffect(() => {
    if (!notif) return;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [notif, onClose]);

  if (!notif) return null;

  const bg = dark ? '#1c1c1e' : '#ffffff';
  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const border = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';

  return (
    <div style={{
      position: 'fixed', top: 76, right: 24, zIndex: 200,
      width: 'min(360px, calc(100vw - 32px))',
      background: bg, color: fg,
      border: `0.5px solid ${border}`,
      borderRadius: 14,
      padding: '14px 16px',
      boxShadow: '0 14px 40px rgba(0,0,0,0.15)',
      animation: 'qp-toast-in 0.3s cubic-bezier(0.2, 0.9, 0.3, 1.2)',
      display: 'flex', alignItems: 'flex-start', gap: 12,
    }}>
      <div style={{
        width: 32, height: 32, borderRadius: 8,
        background: notif.tone === 'success' ? 'oklch(0.95 0.05 145)' : 'oklch(0.95 0.05 50)',
        color: notif.tone === 'success' ? 'oklch(0.45 0.16 145)' : 'oklch(0.5 0.16 50)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
      }}>
        <Icon name={notif.icon || 'bell'} size={16} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 2 }}>{notif.title}</div>
        <div style={{ fontSize: 12, color: sub, lineHeight: 1.45 }}>{notif.message}</div>
      </div>
      <button
        onClick={onClose}
        style={{
          width: 22, height: 22, borderRadius: 6, border: 'none',
          background: 'transparent', color: sub, cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}
      >
        <Icon name="close" size={12} />
      </button>
    </div>
  );
}
