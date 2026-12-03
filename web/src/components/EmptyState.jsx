import { Icon } from './Icon.jsx';

export function EmptyState({ icon, text, sub, dark }) {
  return (
    <div style={{
      padding: '28px 16px', textAlign: 'center',
      borderRadius: 12, border: `0.5px dashed ${dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'}`,
      color: sub, fontSize: 13,
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
    }}>
      <Icon name={icon} size={20} />
      {text}
    </div>
  );
}
