import React from 'react';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { detectPlatform, useInstallPrompt } from '../../hooks/useInstallPrompt.js';
import { theme } from '../../lib/theme.js';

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
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      strokeLinejoin="round" style={{ verticalAlign: '-2px' }} aria-label="icône Partager">
      <path d="M12 3v12M7 8l5-5 5 5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

export function InstallAppModal({ open, onClose, dark }) {
  const [tab, setTab] = React.useState(detectPlatform);
  const { canPrompt, promptInstall, installed } = useInstallPrompt();
  const t = theme(dark);
  const dialogBg = dark ? '#1c1c1e' : '#ffffff';
  const border = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
  const soft = dark ? 'rgba(255,255,255,0.06)' : '#f5f5f7';

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleInstall = async () => {
    if (await promptInstall()) onClose();
  };

  return (
    <div onClick={onClose} style={{
      position: 'fixed', inset: 0, zIndex: 95,
      background: dark ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.25)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      animation: 'qp-overlay-fade 0.2s ease',
    }}>
      <div role="dialog" aria-modal="true" aria-labelledby="install-title" onClick={e => e.stopPropagation()} style={{
        width: 'min(460px, 100%)', maxHeight: '100%', overflow: 'auto',
        background: dialogBg, color: t.fg, borderRadius: 20, border: `0.5px solid ${border}`,
        boxShadow: '0 30px 80px rgba(0,0,0,0.25)', padding: 24,
        animation: 'qp-modal-in 0.25s cubic-bezier(0.2, 0.9, 0.3, 1.2)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
          <img src="/icon.svg" alt="" width={52} height={52} style={{ borderRadius: 13, flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            <h2 id="install-title" style={{ margin: 0, fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em' }}>Installer Tek3D</h2>
            <div style={{ fontSize: 12.5, color: t.sub, marginTop: 3 }}>
              Une icône sur ton écran d'accueil, en plein écran, sans barre de navigateur.
            </div>
          </div>
          <button onClick={onClose} aria-label="Fermer" style={{
            width: 28, height: 28, borderRadius: 8, border: 'none', background: soft, color: t.fg,
            cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <Icon name="close" size={14} />
          </button>
        </div>

        {installed ? (
          <div style={{ padding: 14, borderRadius: 12, background: soft, fontSize: 13.5 }}>
            C'est déjà installé : tu utilises l'app Tek3D.
          </div>
        ) : (
          <>
            {canPrompt && (
              <div style={{ marginBottom: 18 }}>
                <Btn variant="primary" size="lg" full onClick={handleInstall}>Installer maintenant</Btn>
                <div style={{ fontSize: 11.5, color: t.sub, textAlign: 'center', marginTop: 8 }}>
                  Ton navigateur peut l'installer directement. Sinon, suis les étapes ci-dessous.
                </div>
              </div>
            )}

            <div role="tablist" style={{ display: 'flex', gap: 4, padding: 3, borderRadius: 10, background: soft, marginBottom: 16 }}>
              {TABS.map(({ id, label }) => (
                <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} style={{
                  flex: 1, height: 30, borderRadius: 8, border: 'none', cursor: 'pointer',
                  fontSize: 12.5, fontWeight: tab === id ? 600 : 500,
                  background: tab === id ? dialogBg : 'transparent', color: tab === id ? t.fg : t.sub,
                  boxShadow: tab === id ? '0 1px 3px rgba(0,0,0,0.12)' : 'none',
                }}>
                  {label}
                </button>
              ))}
            </div>

            <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {STEPS[tab].map((step, i) => (
                <li key={i} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', fontSize: 13.5, lineHeight: 1.5 }}>
                  <span style={{
                    width: 22, height: 22, borderRadius: '50%', flexShrink: 0, marginTop: 1,
                    background: dark ? '#f5f5f7' : '#1d1d1f', color: dark ? '#1d1d1f' : '#fff',
                    fontSize: 11.5, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  }}>{i + 1}</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}
