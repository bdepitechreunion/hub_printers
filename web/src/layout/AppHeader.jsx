import { Avatar } from '../components/Avatar.jsx';
import { Btn } from '../components/Button.jsx';
import { Icon } from '../components/Icon.jsx';
import { isStandalone } from '../hooks/useInstallPrompt.js';
import { theme } from '../lib/theme.js';

export function AppHeader({
  me, dark, activeView, searchQuery, onSearchChange,
  stats: { printingCount, availableCount, todayCount, myUpcomingCount },
  onOpenStats, onOpenMyReservations, onToggleView, onOpenAdmin, onReserve, onLogout, onOpenInstall,
}) {
  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const border = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const headerBg = dark ? 'rgba(10,10,10,0.75)' : 'rgba(250,250,250,0.78)';
  const fieldBg = dark ? 'rgba(255,255,255,0.04)' : '#ffffff';

  return (
    <header style={{
      position: 'sticky', top: 0, zIndex: 50,
      background: headerBg,
      backdropFilter: 'blur(24px) saturate(160%)',
      WebkitBackdropFilter: 'blur(24px) saturate(160%)',
      borderBottom: `0.5px solid ${border}`,
      padding: '12px 24px',
      display: 'flex', alignItems: 'center', gap: 16,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
        <img src="/icon.svg" alt="" width={30} height={30} style={{ borderRadius: 8, display: 'block' }} />
        <div>
          <div style={{ fontWeight: 600, fontSize: 14, letterSpacing: '-0.005em' }}>Tek3D</div>
          <div style={{ fontSize: 10.5, color: sub, marginTop: -1 }}>Epitech · Planning imprimantes 3D</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 18, marginLeft: 16, paddingLeft: 16, borderLeft: `0.5px solid ${border}` }}>
        <InlineStat dot="oklch(0.72 0.16 50)" label="En impression" value={printingCount} fg={fg} sub={sub} />
        <InlineStat dot="oklch(0.72 0.16 145)" label="Disponibles" value={availableCount} fg={fg} sub={sub} />
        <InlineStat label="Réservations 24h" value={todayCount} fg={fg} sub={sub} />
      </div>

      <div style={{ flex: 1 }} />

      {me ? (
        <>
          {/* Search */}
          <div style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '0 12px', height: 34,
            borderRadius: 10, border: `0.5px solid ${border}`, background: fieldBg,
            width: 240, color: sub,
          }}>
            <Icon name="search" size={14} />
            <input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Rechercher un étudiant…"
              style={{
                flex: 1, height: '100%', border: 'none', background: 'transparent',
                outline: 'none', fontSize: 12.5, color: fg, minWidth: 0,
              }}
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: sub, padding: 0, display: 'flex' }}
              >
                <Icon name="close" size={12} />
              </button>
            )}
          </div>

          <Btn variant="secondary" size="sm" icon="sparkle" onClick={onOpenStats}>
            Statistiques
          </Btn>

          <Btn variant="secondary" size="sm" icon="history" onClick={onOpenMyReservations}>
            Mes réservations
            {myUpcomingCount > 0 && (
              <span style={{
                marginLeft: 6, padding: '0 6px', height: 16, borderRadius: 999,
                background: '#1d1d1f', color: '#fff', fontSize: 10.5, fontWeight: 600,
                display: 'inline-flex', alignItems: 'center', fontVariantNumeric: 'tabular-nums',
              }}>{myUpcomingCount}</span>
            )}
          </Btn>

          <Btn
            variant="secondary"
            size="sm"
            icon={activeView === 'camera' ? 'list' : 'grid'}
            onClick={onToggleView}
          >
            {activeView === 'camera' ? 'Planning' : 'Caméras'}
          </Btn>

          {me.isAdmin && (
            <Btn variant="secondary" size="sm" icon="settings" onClick={onOpenAdmin}>
              Admin
            </Btn>
          )}

          {onOpenInstall && !isStandalone() && (
            <Btn variant="secondary" size="sm" onClick={onOpenInstall}>Installer l'app</Btn>
          )}

          <Btn variant="primary" size="sm" icon="plus" onClick={() => onReserve(null)}>Réserver</Btn>

          {/* User */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingLeft: 12, borderLeft: `0.5px solid ${border}` }}>
            <Avatar first={me.firstName} last={me.lastName} size={30} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 500 }}>{me.firstName} {me.lastName}</div>
              <div style={{ fontSize: 10.5, color: sub }}>{me.login}</div>
            </div>
            <button
              onClick={onLogout}
              title="Déconnexion"
              style={{
                width: 28, height: 28, borderRadius: 7, border: 'none',
                background: 'transparent', color: sub, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}
              onMouseEnter={e => { e.currentTarget.style.background = dark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)'; }}
              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
            >
              <Icon name="logout" size={14} />
            </button>
          </div>
        </>
      ) : (
        <div style={{ fontSize: 11.5, color: sub }}>
          Vue publique caméras
        </div>
      )}
    </header>
  );
}

function InlineStat({ dot, label, value, fg, sub }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
      {dot && <span style={{ width: 7, height: 7, borderRadius: '50%', background: dot }} />}
      <span style={{ fontSize: 11.5, color: sub }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: fg, fontVariantNumeric: 'tabular-nums' }}>{value}</span>
    </div>
  );
}
