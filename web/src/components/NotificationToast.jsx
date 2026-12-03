import React from 'react';
import { Icon } from './Icon.jsx';
import { IconButton } from './Button.jsx';

export function NotificationToast({ notif, onClose }) {
  React.useEffect(() => {
    if (!notif) return;
    const t = setTimeout(onClose, 6000);
    return () => clearTimeout(t);
  }, [notif, onClose]);

  if (!notif) return null;

  return (
    <div className={`toast toast--${notif.tone === 'success' ? 'success' : 'warn'}`} role="status" aria-live="polite">
      <span className="toast__icon"><Icon name={notif.icon || 'bell'} size={16} /></span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="toast__title">{notif.title}</div>
        <div className="toast__msg">{notif.message}</div>
      </div>
      <IconButton icon="close" label="Fermer la notification" size="sm" onClick={onClose} />
    </div>
  );
}
