import React from 'react';
import { Avatar } from '../components/Avatar.jsx';
import { Btn } from '../components/Button.jsx';
import { Icon } from '../components/Icon.jsx';
import { LiveStatus } from '../components/LiveStatus.jsx';
import { PushToggle } from '../components/PushToggle.jsx';
import { isStandalone } from '../hooks/useInstallPrompt.js';
import './shell.css';

export function Brand() {
  return (
    <div className="brand">
      <img className="brand__logo" src="/icon.svg" alt="" width={32} height={32} />
      <div>
        <div className="brand__name">Tek3D</div>
        <div className="brand__tag">Imprimantes 3D · Epitech Réunion</div>
      </div>
    </div>
  );
}

export function SearchField({ value, onChange, block = false }) {
  return (
    <label className={`search${block ? ' search--block' : ''}`}>
      <Icon name="search" size={15} />
      <span className="sr-only">Rechercher un étudiant</span>
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Rechercher un étudiant…"
        enterKeyHint="search"
      />
      {value && (
        <button type="button" className="icon-btn icon-btn--sm" onClick={() => onChange('')} aria-label="Effacer la recherche">
          <Icon name="close" size={12} />
        </button>
      )}
    </label>
  );
}

export function ViewSwitch({ activeView, onNavigate }) {
  return (
    <nav className="segmented" aria-label="Vues">
      <button type="button" className="segmented__btn" aria-current={activeView === 'dashboard' ? 'page' : undefined} onClick={() => onNavigate('dashboard')}>
        <Icon name="calendar" size={14} /> Planning
      </button>
      <button type="button" className="segmented__btn" aria-current={activeView === 'camera' ? 'page' : undefined} onClick={() => onNavigate('camera')}>
        <Icon name="camera" size={14} /> Caméras
      </button>
    </nav>
  );
}

export function AppHeader({
  me, activeView, searchQuery, onSearchChange, myUpcomingCount = 0,
  onOpenStats, onOpenMyReservations, onNavigate, onOpenAdmin, onReserve, onLogout, onOpenInstall,
  themePref, onThemeChange, wsStatus, push,
}) {
  return (
    <header className="header">
      <Brand />

      {me && (
        <div className="header__nav">
          <ViewSwitch activeView={activeView} onNavigate={onNavigate} />
        </div>
      )}

      <div className="header__spacer" />

      {wsStatus && <LiveStatus status={wsStatus} hideLabelOnMobile />}

      {me ? (
        <div className="header__actions">
          {activeView === 'dashboard' && <SearchField value={searchQuery} onChange={onSearchChange} />}

          <Btn variant="ghost" size="sm" icon="chart" onClick={onOpenStats} className="header__hide-md">Statistiques</Btn>

          <Btn variant="ghost" size="sm" icon="history" onClick={onOpenMyReservations} className="header__hide-sm">
            Mes réservations
            {myUpcomingCount > 0 && <span className="btn__badge">{myUpcomingCount}</span>}
          </Btn>

          {me.isAdmin && (
            <Btn variant="secondary" size="sm" icon="settings" onClick={onOpenAdmin} className="header__hide-sm">Admin</Btn>
          )}

          <Btn variant="primary" size="sm" icon="plus" onClick={() => onReserve(null)} className="header__hide-sm">Réserver</Btn>

          <AccountMenu
            me={me}
            onLogout={onLogout}
            onOpenInstall={onOpenInstall}
            onOpenAdmin={onOpenAdmin}
            themePref={themePref}
            onThemeChange={onThemeChange}
            push={push}
          />
        </div>
      ) : (
        <span className="pill st-offline"><Icon name="camera" size={13} />Vue publique</span>
      )}
    </header>
  );
}

const THEMES = [
  { id: 'auto', label: 'Auto', icon: 'monitor' },
  { id: 'light', label: 'Clair', icon: 'sun' },
  { id: 'dark', label: 'Sombre', icon: 'moon' },
];

function AccountMenu({ me, onLogout, onOpenInstall, onOpenAdmin, themePref, onThemeChange, push }) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef(null);

  React.useEffect(() => {
    if (!open) return;
    const onDown = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); window.removeEventListener('keydown', onKey); };
  }, [open]);

  const run = (fn) => () => { setOpen(false); fn?.(); };

  return (
    <div className="menu-anchor" ref={ref}>
      <button type="button" className="account-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(o => !o)} aria-label="Mon compte">
        <Avatar first={me.firstName} last={me.lastName} src={me.avatarUrl} size={28} />
        <span className="account-btn__name truncate header__hide-md">{me.firstName}</span>
        <Icon name="chevron-down" size={14} className="header__hide-sm" />
      </button>

      {open && (
        <div className="menu" role="menu">
          <div className="menu__who">
            <Avatar first={me.firstName} last={me.lastName} src={me.avatarUrl} size={38} />
            <div style={{ minWidth: 0 }}>
              <div className="menu__name truncate">{me.firstName} {me.lastName}</div>
              <div className="menu__login truncate">{me.login}</div>
            </div>
          </div>

          {onThemeChange && (
            <div className="menu__group">
              <span className="eyebrow">Apparence</span>
              <div className="segmented" role="tablist" aria-label="Thème">
                {THEMES.map(t => (
                  <button key={t.id} type="button" role="tab" className="segmented__btn" aria-selected={themePref === t.id} onClick={() => onThemeChange(t.id)}>
                    <Icon name={t.icon} size={13} />{t.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {push && push.status !== 'unsupported' && (
            <div className="menu__group">
              <PushToggle push={push} />
            </div>
          )}

          {me.isAdmin && (
            <button type="button" role="menuitem" className="menu__item" onClick={run(onOpenAdmin)}>
              <Icon name="settings" size={16} />Administration
            </button>
          )}
          {onOpenInstall && !isStandalone() && (
            <button type="button" role="menuitem" className="menu__item" onClick={run(onOpenInstall)}>
              <Icon name="download" size={16} />Installer l'app
            </button>
          )}
          <button type="button" role="menuitem" className="menu__item menu__item--danger" onClick={run(onLogout)}>
            <Icon name="logout" size={16} />Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

/** Barre d'onglets en bas d'écran (téléphone / PWA). */
export function TabBar({ activeView, onNavigate, onReserve, onOpenMyReservations, onOpenStats, myUpcomingCount = 0 }) {
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      <button type="button" className="tab" aria-current={activeView === 'dashboard' ? 'page' : undefined} onClick={() => onNavigate('dashboard')}>
        <Icon name="calendar" size={21} />Planning
      </button>
      <button type="button" className="tab" aria-current={activeView === 'camera' ? 'page' : undefined} onClick={() => onNavigate('camera')}>
        <Icon name="camera" size={21} />Caméras
      </button>
      <button type="button" className="tab tab--cta" onClick={() => onReserve(null)} aria-label="Réserver un créneau">
        <span className="tab__fab"><Icon name="plus" size={22} stroke={2.2} /></span>
      </button>
      <button type="button" className="tab" onClick={onOpenMyReservations}>
        <Icon name="history" size={21} />Mes résas
        {myUpcomingCount > 0 && <span className="tab__badge tnum">{myUpcomingCount}</span>}
      </button>
      <button type="button" className="tab" onClick={onOpenStats}>
        <Icon name="chart" size={21} />Stats
      </button>
    </nav>
  );
}
