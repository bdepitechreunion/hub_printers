import React from 'react';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { Overlay } from '../../components/Overlay.jsx';
import { detectPlatform, useInstallPrompt } from '../../hooks/useInstallPrompt.js';
import './install.css';

const TABS = [
  { id: 'ios', label: 'iPhone / iPad' },
  { id: 'android', label: 'Android' },
  { id: 'desktop', label: 'Ordinateur' },
];

const STEPS = {
  ios: [
    <>Ouvre le site dans <b>Safari</b>.</>,
    <>Touche le bouton <b>Partager</b> <ShareGlyph /> en bas de l'écran (en haut sur iPad).</>,
    <>Fais défiler et choisis <b>« Sur l'écran d'accueil »</b>.</>,
    <>Vérifie que <b>« Ouvrir comme app web »</b> est activé, puis touche <b>Ajouter</b>.</>,
  ],
  android: [
    <>Ouvre le site dans <b>Chrome</b>.</>,
    <>Touche le menu <b>⋮</b> en haut à droite.</>,
    <>Choisis <b>« Installer l'application »</b> (ou <b>« Ajouter à l'écran d'accueil »</b>).</>,
    <>Confirme avec <b>Installer</b> : Tek3D apparaît avec tes autres apps.</>,
  ],
  desktop: [
    <>Ouvre le site dans <b>Chrome</b> ou <b>Edge</b>.</>,
    <>Clique sur l'icône <b>d'installation</b> à droite de la barre d'adresse.</>,
    <>Ou ouvre le menu <b>⋮</b> → <b>« Installer Tek3D… »</b> (parfois rangé dans <b>« Caster, enregistrer et partager »</b>).</>,
    <>Sur Mac avec Safari : menu <b>Fichier</b> → <b>« Ajouter au Dock »</b>.</>,
  ],
};

function ShareGlyph() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" style={{ display: 'inline-block', verticalAlign: '-2px' }} aria-label="icône Partager">
      <path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

export function InstallAppModal({ open, onClose }) {
  const [tab, setTab] = React.useState(detectPlatform);
  const { canPrompt, promptInstall, installed } = useInstallPrompt();

  if (!open) return null;

  const handleInstall = async () => {
    if (await promptInstall()) onClose();
  };

  return (
    <Overlay
      variant="dialog"
      width={480}
      onClose={onClose}
      zIndex={140}
      title="Installer Tek3D"
      subtitle="Une icône sur ton écran d'accueil, en plein écran, sans barre de navigateur."
      icon={<img className="install__icon" src="/icon.svg" alt="" />}
    >
      {installed ? (
        <div className="banner st-available">
          <Icon name="check" size={16} style={{ marginTop: 1 }} />
          <div className="banner__body">C'est déjà installé : tu utilises l'app Tek3D.</div>
        </div>
      ) : (
        <>
          {canPrompt && (
            <div>
              <Btn variant="primary" size="lg" full icon="download" onClick={handleInstall}>Installer maintenant</Btn>
              <div className="subtle" style={{ fontSize: 'var(--fs-xs)', textAlign: 'center', marginTop: 8 }}>
                Ton navigateur peut l'installer directement. Sinon, suis les étapes ci-dessous.
              </div>
            </div>
          )}

          <div>
            <div className="segmented install__tabs" role="tablist" aria-label="Appareil">
              {TABS.map(({ id, label }) => (
                <button key={id} type="button" role="tab" className="segmented__btn" aria-selected={tab === id} onClick={() => setTab(id)}>
                  {label}
                </button>
              ))}
            </div>

            <ol className="install__steps">
              {STEPS[tab].map((step, i) => (
                <li key={i} className="install__step">
                  <span className="install__num">{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}
    </Overlay>
  );
}
