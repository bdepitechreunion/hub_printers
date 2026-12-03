import React from 'react';
import { loginWithGitHub, takeAuthRedirectError } from '../../api/auth.js';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { InstallAppModal } from '../install/InstallAppModal.jsx';
import { isStandalone } from '../../hooks/useInstallPrompt.js';
import './auth.css';

function GitHubMark({ size = 18, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color} aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

// ── LoginScreen ────────────────────────────────────────────────────────────
// Connexion GitHub uniquement (comptes @epitech.eu, vérifié côté Supabase).

export function LoginScreen() {
  const [error, setError] = React.useState(() => takeAuthRedirectError() || '');
  const [loading, setLoading] = React.useState(false);
  const [installOpen, setInstallOpen] = React.useState(false);

  const handleGitHub = async () => {
    setError('');
    setLoading(true);
    const result = await loginWithGitHub();
    if (result.error) { setError(result.error); setLoading(false); }
    // sinon : redirection vers GitHub, on garde l'état « chargement »
  };

  return (
    <div className="auth">
      <aside className="auth__brand">
        <span className="auth__pixel auth__pixel--a" aria-hidden="true" />
        <span className="auth__pixel auth__pixel--b" aria-hidden="true" />
        <span className="auth__pixel auth__pixel--c" aria-hidden="true" />
        <div className="auth__logo-row">
          <img src="/icon.svg" alt="" />
          <span>Tek3D</span>
        </div>
        <div>
          <h1 className="auth__headline">Les imprimantes 3D du hub</h1>
          <p className="auth__tagline"><span className="tag">sans file d'attente</span></p>
          <p className="auth__lead">Réserve un créneau, suis ton impression en direct et récupère ta pièce au bon moment.</p>
        </div>
        <div className="auth__features">
          <span className="tag">Planning 24 h</span>
          <span className="tag">Caméras en direct</span>
          <span className="tag">Rappels de créneau</span>
        </div>
      </aside>

      <main className="auth__panel">
        <div className="auth__card">
          <h2 className="auth__title">Connexion</h2>
          <p className="auth__text">
            Connecte-toi avec ton compte GitHub. Ton email principal GitHub doit être
            ton adresse <strong>@epitech.eu</strong>.
          </p>

          <Btn variant="primary" size="lg" full onClick={handleGitHub} disabled={loading}>
            <GitHubMark />
            {loading ? 'Redirection vers GitHub…' : 'Continuer avec GitHub'}
          </Btn>

          {error && (
            <div className="banner st-error auth__error" role="alert">
              <Icon name="close" size={15} style={{ marginTop: 1 }} />
              <div className="banner__body">{error}</div>
            </div>
          )}

          <div className="auth__note">
            <Icon name="user" size={14} style={{ marginTop: 1 }} />
            Réservé aux étudiants et au staff d'Epitech Réunion.
          </div>

          {!isStandalone() && (
            <div className="auth__install">
              <span>Sur ton téléphone ?</span>
              <Btn variant="secondary" size="sm" icon="download" onClick={() => setInstallOpen(true)}>Installer l'app</Btn>
            </div>
          )}
        </div>
      </main>
      <InstallAppModal open={installOpen} onClose={() => setInstallOpen(false)} />
    </div>
  );
}
