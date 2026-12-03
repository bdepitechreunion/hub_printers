import React from 'react';
import { Btn, IconButton } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { AdminPanel } from './AdminPanel.jsx';
import './admin.css';

/** Panneau admin plein écran (overlay). */
export function AdminOverlay({ onClose, ...panelProps }) {
  React.useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay')) onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  return (
    <div className="admin" role="dialog" aria-modal="true" aria-labelledby="admin-title">
      <header className="header admin__head">
        <span className="admin__badge"><Icon name="settings" size={17} /></span>
        <div>
          <div id="admin-title" className="admin__title">Administration</div>
          <div className="admin__subtitle">Tek3D · imprimantes et réservations</div>
        </div>
        <div className="header__spacer" />
        <Btn
          variant="secondary" size="sm" icon="monitor" iconRight="external"
          onClick={() => window.open(window.location.origin + '/kiosk', '_blank')}
          className="header__hide-sm"
        >
          Mode kiosque
        </Btn>
        <IconButton icon="close" label="Fermer l'administration" onClick={onClose} />
      </header>
      <AdminPanel {...panelProps} />
    </div>
  );
}
