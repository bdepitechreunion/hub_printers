import { Icon } from './Icon.jsx';

const HINTS = {
  unsupported: 'Disponible sur le site en ligne, dans un navigateur récent.',
  install: 'Sur iPhone, installe d\'abord l\'app sur l\'écran d\'accueil.',
  denied: 'Bloquées dans les réglages du navigateur pour ce site.',
  off: 'Début, fin ou échec de ton impression, et rappel avant ton créneau.',
  on: 'Activées sur cet appareil.',
  busy: '…',
};

/** Interrupteur « Notifications » de l'appareil courant. */
export function PushToggle({ push, onInstall }) {
  const { status, error, enable, disable } = push;
  const on = status === 'on';
  const actionable = status === 'on' || status === 'off';
  return (
    <div className="push-toggle">
      <div className="push-toggle__row">
        <Icon name="bell" size={16} />
        <span className="push-toggle__label">Notifications</span>
        {actionable || status === 'busy' ? (
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Notifications sur cet appareil"
            className="switch"
            disabled={status === 'busy'}
            onClick={on ? disable : enable}
          >
            <span className="switch__knob" />
          </button>
        ) : status === 'install' && onInstall ? (
          <button type="button" className="push-toggle__link" onClick={onInstall}>Installer</button>
        ) : null}
      </div>
      <p className="push-toggle__hint">{error || HINTS[status]}</p>
    </div>
  );
}
