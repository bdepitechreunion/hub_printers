import { Icon } from '../../components/Icon.jsx';
import { AdminPanel } from './AdminPanel.jsx';
import { theme } from '../../lib/theme.js';

/** Panneau admin plein écran (overlay). */
export function AdminOverlay({ dark, onClose, ...panelProps }) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200,
      background: dark ? '#0a0a0a' : '#fafafa',
      display: 'flex', flexDirection: 'column',
      animation: 'qp-overlay-fade 0.2s ease',
    }}>
      <div style={{
        padding: '12px 24px', borderBottom: `0.5px solid ${dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)'}`,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: dark ? 'rgba(10,10,10,0.75)' : 'rgba(250,250,250,0.78)',
        backdropFilter: 'blur(24px)',
      }}>
        <div style={{ fontWeight: 600, fontSize: 14 }}>Admin Panel</div>
        <button
          onClick={onClose}
          style={{
            width: 28, height: 28, borderRadius: 8, border: 'none',
            background: dark ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)',
            color: theme(dark).fg, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Icon name="close" size={14} />
        </button>
      </div>
      <div style={{ flex: 1, overflow: 'auto' }}>
        <AdminPanel dark={dark} {...panelProps} />
      </div>
    </div>
  );
}
