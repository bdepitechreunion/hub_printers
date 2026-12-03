import React from 'react';
import { loginWithGitHub, loginWithPassword, takeAuthRedirectError } from '../../api/auth.js';
import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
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
      <div style={{ width: 32, height: 32, borderRadius: 8, background: '#1d1d1f', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="printer" size={18} color="#fff" />
      </div>
      <div>
        <div style={{ fontWeight: 600, fontSize: 15, letterSpacing: '-0.005em' }}>Tek3D</div>
        <div style={{ fontSize: 11, color: sub }}>Epitech · Planning imprimantes 3D</div>
      </div>
    </div>
  );
}

function AuthField({ label, type = 'text', value, onChange, placeholder, error, autoFocus, dark }) {
  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const border = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';
  const fieldBg = dark ? 'rgba(255,255,255,0.04)' : '#f5f5f7';
  return (
    <div>
      <label style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', color: sub, display: 'block', marginBottom: 6 }}>
        {label}
      </label>
      <input
        type={type}
        autoFocus={autoFocus}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        style={{
          width: '100%', height: 42, padding: '0 14px',
          borderRadius: 10, border: `0.5px solid ${error ? 'oklch(0.6 0.18 25)' : border}`,
          background: fieldBg, color: fg,
          fontSize: 14, outline: 'none', boxSizing: 'border-box',
        }}
      />
    </div>
  );
}

// ── LoginScreen ────────────────────────────────────────────────────────────
// Connexion GitHub (comptes @epitech.eu uniquement, vérifié côté Supabase).
// Le formulaire mot de passe reste pour les comptes créés avant GitHub.

function GitHubMark({ size = 18, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill={color} aria-hidden="true">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

export function LoginScreen({ onLogin, dark }) {
  const [error, setError] = React.useState(() => takeAuthRedirectError() || '');
  const [loading, setLoading] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);
  const [login, setLogin] = React.useState('');
  const [password, setPassword] = React.useState('');

  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const border = dark ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)';

  const handleGitHub = async () => {
    setError('');
    setLoading(true);
    const result = await loginWithGitHub();
    if (result.error) { setError(result.error); setLoading(false); }
    // sinon : redirection vers GitHub, on garde l'état « chargement »
  };

  const handlePassword = async (e) => {
    e.preventDefault();
    setLoading(true);
    const result = await loginWithPassword(login, password);
    setLoading(false);
    if (result.error) { setError(result.error); return; }
    onLogin(result.user);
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
        {loading && !showPassword ? 'Redirection vers GitHub…' : 'Continuer avec GitHub'}
      </Btn>

      {error && <div style={{ fontSize: 12.5, color: 'oklch(0.55 0.18 25)', marginTop: 12, lineHeight: 1.45 }}>{error}</div>}

      <div style={{ marginTop: 20, paddingTop: 20, borderTop: `0.5px solid ${border}` }}>
        {showPassword ? (
          <form onSubmit={handlePassword} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <AuthField label="Login Epitech" value={login} onChange={e => { setLogin(e.target.value); setError(''); }}
              placeholder="prenom.nom@epitech.eu" error={!!error} autoFocus dark={dark} />
            <AuthField label="Mot de passe" type="password" value={password} onChange={e => { setPassword(e.target.value); setError(''); }}
              placeholder="••••••••" error={!!error} dark={dark} />
            <Btn variant="secondary" size="md" full disabled={loading}>
              {loading ? 'Vérification…' : 'Se connecter avec le mot de passe'}
            </Btn>
          </form>
        ) : (
          <div style={{ textAlign: 'center', fontSize: 13, color: sub }}>
            Compte créé avant GitHub ?{' '}
            <button onClick={() => { setShowPassword(true); setError(''); }}
              style={{ background: 'none', border: 'none', color: fg, fontWeight: 600, cursor: 'pointer', fontSize: 13, padding: 0 }}>
              Connexion par mot de passe
            </button>
          </div>
        )}
      </div>
    </AuthCard>
  );
}
