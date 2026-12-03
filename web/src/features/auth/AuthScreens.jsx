import React from 'react';
import { loginWithGitHub, takeAuthRedirectError } from '../../api/auth.js';
import { Btn } from '../../components/Button.jsx';
import { InstallAppModal } from '../install/InstallAppModal.jsx';
import { isStandalone } from '../../hooks/useInstallPrompt.js';
import { theme } from '../../lib/theme.js';

function AuthCard({ dark, children }) {
  const bg = dark ? '#000' : '#fafafa';
  const card = dark ? '#1c1c1e' : '#ffffff';
  const border = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
  return (
    <div style={{
      minHeight: '100vh', background: bg,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 24,
      fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Inter", system-ui, sans-serif',
    }}>
      <div style={{
        width: 'min(420px, 100%)',
        background: card, border: `0.5px solid ${border}`,
        borderRadius: 20, padding: 36,
        boxShadow: '0 20px 60px rgba(0,0,0,0.08)',
      }}>
        {children}
      </div>
    </div>
  );
}

function AuthBrand({ sub }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 28 }}>
      <img src="/icon.svg" alt="" width={36} height={36} style={{ borderRadius: 9, display: 'block' }} />
      <div>
        <div style={{ fontWeight: 600, fontSize: 15, letterSpacing: '-0.005em' }}>Tek3D</div>
        <div style={{ fontSize: 11, color: sub }}>Epitech · Planning imprimantes 3D</div>
      </div>
    </div>
  );
}

// ── LoginScreen ────────────────────────────────────────────────────────────
// Connexion GitHub uniquement (comptes @epitech.eu, vérifié côté Supabase).

function GitHubMark({ size = 18, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color} aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function LoginScreen({ dark }) {
  const [error, setError] = React.useState(() => takeAuthRedirectError() || '');
  const [loading, setLoading] = React.useState(false);
  const [installOpen, setInstallOpen] = React.useState(false);

  const fg = theme(dark).fg;
  const sub = theme(dark).sub;

  const handleGitHub = async () => {
    setError('');
    setLoading(true);
    const result = await loginWithGitHub();
    if (result.error) { setError(result.error); setLoading(false); }
    // sinon : redirection vers GitHub, on garde l'état « chargement »
  };

  return (
    <AuthCard dark={dark}>
      <AuthBrand sub={sub} />
      <h1 style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-0.02em', margin: '0 0 6px', color: fg }}>
        Connexion
      </h1>
      <p style={{ fontSize: 13.5, color: sub, margin: '0 0 24px', lineHeight: 1.5 }}>
        Connecte-toi avec ton compte GitHub. Ton email principal GitHub doit être
        ton adresse <strong style={{ color: fg }}>@epitech.eu</strong>.
      </p>

      <Btn variant="primary" size="lg" full onClick={handleGitHub} disabled={loading}>
        <GitHubMark />
        {loading ? 'Redirection vers GitHub…' : 'Continuer avec GitHub'}
      </Btn>

      {error && <div style={{ fontSize: 12.5, color: 'oklch(0.55 0.18 25)', marginTop: 12, lineHeight: 1.45 }}>{error}</div>}

      {!isStandalone() && (
        <div style={{ marginTop: 20, paddingTop: 18, borderTop: `0.5px solid ${dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)'}`, textAlign: 'center', fontSize: 13, color: sub }}>
          Sur ton téléphone ?{' '}
          <button onClick={() => setInstallOpen(true)}
            style={{ background: 'none', border: 'none', color: fg, fontWeight: 600, cursor: 'pointer', fontSize: 13, padding: 0 }}>
            Installer l'app
          </button>
        </div>
      )}
      <InstallAppModal open={installOpen} onClose={() => setInstallOpen(false)} dark={dark} />
    </AuthCard>
  );
}
