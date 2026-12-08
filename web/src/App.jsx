// App.jsx - shell : routing, session, données partagées et orchestration des vues.
import React from 'react';
import { addReservation, deleteReservation } from './api/reservations.js';
import { DISPLAY, IS_KIOSK, RESERVATION_LIMIT_24H, ROUTES } from './config.js';
import { BDE_IDENTITY, isBdeReservation } from './lib/bde.js';
import { PRINTERS, printerById } from './lib/printers.js';
import {
  buildLivePrintSlots, buildMaintenanceSlots, computePrinterStatus, findActiveReservation,
} from './lib/schedule.js';
import { isPrintingState, mergePrinterStatus, normalizeRemainingMinutes } from './lib/telemetry.js';
import { elapsedMin, fmtDuration, fmtRelativeFuture, fmtTime } from './lib/time.js';
import { useAuth } from './hooks/useAuth.js';
import { applyColorScheme, useColorScheme } from './hooks/useColorScheme.js';
import { useMaintenance } from './hooks/useMaintenance.js';
import { useCameraTelemetry, usePrinterTelemetry } from './hooks/usePrinterTelemetry.js';
import { unsubscribeThisDevice, usePushNotifications } from './hooks/usePushNotifications.js';
import { useReservations } from './hooks/useReservations.js';
import { useRoute } from './hooks/useRoute.js';

import { NotificationToast } from './components/NotificationToast.jsx';
import { AppHeader, SearchField, TabBar } from './layout/AppHeader.jsx';
import { AdminOverlay } from './features/admin/AdminOverlay.jsx';
import { LoginScreen } from './features/auth/AuthScreens.jsx';
import { InstallAppModal } from './features/install/InstallAppModal.jsx';
import { CameraView } from './features/camera/CameraView.jsx';
import { KioskView } from './features/kiosk/KioskView.jsx';
import { DashboardView } from './features/planning/DashboardView.jsx';
import { MyReservationsPanel } from './features/planning/MyReservationsPanel.jsx';
import { PrinterDetailPanel } from './features/planning/PrinterDetailPanel.jsx';
import { ClaimPrintModal } from './features/planning/ClaimPrintModal.jsx';
import { ReserveModal } from './features/planning/ReserveModal.jsx';
import { StatsPanel } from './features/planning/StatsPanel.jsx';

const LIMIT_REACHED_NOTIF = {
  title: 'Limite atteinte',
  message: `Tu as déjà ${RESERVATION_LIMIT_24H} réservations sur 24h, toutes imprimantes confondues.`,
  icon: 'clock', tone: 'warn',
};

// Mise à jour optimiste de la télémétrie après une commande admin.
function applyPrinterCommand(telemetryMap, printerId, cmd) {
  const cur = telemetryMap[printerId] || {};
  switch (cmd) {
    case 'stop':
      return {
        ...telemetryMap,
        [printerId]: {
          ...cur, state: 'idle',
          progress: null, remaining_min: null,
          current_file: null, layer_current: null, layer_total: null,
        },
      };
    case 'pause':  return { ...telemetryMap, [printerId]: { ...cur, state: 'paused' } };
    case 'resume': return { ...telemetryMap, [printerId]: { ...cur, state: 'printing' } };
    default:       return telemetryMap;
  }
}

export default function App() {
  const display = DISPLAY;
  const { pathname, navigate } = useRoute();
  const { me, loading: authLoading, logout } = useAuth();
  const {
    reservations, setReservations, loading: loadingReservations, wsStatus, reload: reloadReservations,
  } = useReservations({ pollMs: IS_KIOSK ? 300_000 : null });
  const { maintenanceMap, refresh: refreshMaintenance } = useMaintenance();
  const { telemetryMap, setTelemetryMap } = usePrinterTelemetry();

  const [searchQuery, setSearchQuery] = React.useState('');
  const [reserveModalOpen, setReserveModalOpen] = React.useState(false);
  const [reserveDefaultPrinter, setReserveDefaultPrinter] = React.useState(null);
  const [reserveDefaultStart, setReserveDefaultStart] = React.useState(null);
  const [myResOpen, setMyResOpen] = React.useState(false);
  const [detailPrinterId, setDetailPrinterId] = React.useState(null);
  const [notif, setNotif] = React.useState(null);
  const [adminPanelOpen, setAdminPanelOpen] = React.useState(false);
  const [claimPrinterId, setClaimPrinterId] = React.useState(null);
  const [statsOpen, setStatsOpen] = React.useState(false);
  const [installOpen, setInstallOpen] = React.useState(false);
  const [cameraFocusId, setCameraFocusId] = React.useState(null);
  const [themePref, setThemePref] = useColorScheme();
  const closeNotif = React.useCallback(() => setNotif(null), []);

  // Le kiosque est toujours en sombre, quelle que soit la préférence de l'appareil.
  React.useEffect(() => {
    if (IS_KIOSK) applyColorScheme('dark');
  }, [themePref]);

  // '/camera' et '/camera/' : un hébergeur statique ajoute souvent le slash final.
  const isPublicCameraRoute = !IS_KIOSK && pathname.replace(/\/$/, '') === ROUTES.camera;
  const activeView = isPublicCameraRoute ? 'camera' : 'dashboard';
  const nowMin = elapsedMin();
  const cameraTelemetryMap = useCameraTelemetry(activeView === 'camera');

  // Réservations réelles + créneaux synthétiques (impressions non assignées, maintenances).
  const reservationsForDisplay = [
    ...reservations,
    ...buildLivePrintSlots(PRINTERS, telemetryMap, reservations, nowMin),
    ...buildMaintenanceSlots(PRINTERS, maintenanceMap, nowMin),
  ].sort((a, b) => a.startMin - b.startMin);

  const push = usePushNotifications(me);

  // Toast in-app si un de mes créneaux commence dans les 30 min (au login).
  React.useEffect(() => {
    if (!me) return;
    const upcoming = reservations
      .filter(r => r.login === me.login && r.startMin > 0 && r.startMin <= 30)
      .sort((a, b) => a.startMin - b.startMin)[0];
    if (!upcoming) return;
    const printer = printerById(upcoming.printerId);
    const timer = setTimeout(() => {
      setNotif({
        title: `Ton créneau sur ${printer.name} commence ${fmtRelativeFuture(upcoming.startMin)}`,
        message: `${upcoming.project} · ${fmtTime(upcoming.startMin)}–${fmtTime(upcoming.startMin + upcoming.durationMin)}. Pense à préparer ton fichier.`,
        icon: 'bell', tone: 'warn',
      });
    }, 1200);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- volontairement déclenché seulement au login
  }, [me]);

  const myReservationCount24h = me
    ? reservations.filter(r => r.login === me.login && !isBdeReservation(r) && r.startMin + r.durationMin > 0 && r.startMin < 24 * 60).length
    : 0;

  // Insertion optimiste + rollback en cas d'échec. Retourne true si enregistré.
  const insertReservation = async (newRes) => {
    setReservations(prev => [...prev, newRes]);
    const ok = await addReservation(newRes);
    if (!ok) setReservations(prev => prev.filter(r => r.id !== newRes.id));
    return ok;
  };

  const handleLogout = async () => {
    // Cet appareil ne doit plus recevoir les notifications de ce compte.
    await unsubscribeThisDevice();
    await logout();
    setAdminPanelOpen(false);
  };

  // asBde : réservation au nom du BDE (admin uniquement), hors quota personnel.
  const handleReserve = async ({ printerId, startMin, durationMin, project, asBde = false }) => {
    setReserveModalOpen(false);
    const bde = asBde && me.isAdmin;
    if (!bde && myReservationCount24h >= RESERVATION_LIMIT_24H) {
      setNotif(LIMIT_REACHED_NOTIF);
      return;
    }

    const ok = await insertReservation({
      id: `res-${Date.now()}`,
      printerId, login: me.login,
      ...(bde ? BDE_IDENTITY : { firstName: me.firstName, lastName: me.lastName }),
      startMin, durationMin, project,
    });
    if (!ok) {
      setNotif({ title: 'Erreur de réservation', message: 'Impossible d\'enregistrer la réservation, réessaie.', icon: 'close', tone: 'warn' });
      return;
    }
    setNotif({
      title: bde ? 'Réservation BDE confirmée' : 'Réservation confirmée',
      message: `${printerById(printerId).name} · ${fmtTime(startMin)}–${fmtTime(startMin + durationMin)} (${fmtDuration(durationMin)})`,
      icon: 'check', tone: 'success',
    });
  };

  const handleCancel = async (id) => {
    setReservations(prev => prev.filter(r => r.id !== id));
    const ok = await deleteReservation(id);
    if (!ok) {
      reloadReservations();
      setNotif({ title: 'Annulation impossible', message: 'La réservation n\'a pas pu être annulée, réessaie.', icon: 'close', tone: 'warn' });
      return;
    }
    setNotif({
      title: 'Réservation annulée',
      message: 'Le créneau est de nouveau disponible pour les autres étudiants.',
      icon: 'trash', tone: 'success',
    });
  };

  // Affecte l'impression en cours (sans réservation) au compte de l'utilisateur,
  // ou au BDE quand un admin le choisit.
  const handleClaimRunningPrint = async (printerId, asBde = false) => {
    if (!me) return;
    const bde = asBde && me.isAdmin;
    if (!bde && myReservationCount24h >= RESERVATION_LIMIT_24H) {
      setNotif(LIMIT_REACHED_NOTIF);
      return;
    }

    const tel = telemetryMap[printerId];
    if (!tel || !isPrintingState(tel.state)) {
      setNotif({
        title: 'Aucune impression active',
        message: 'Cette imprimante n\'est pas en impression en ce moment.',
        icon: 'clock', tone: 'warn',
      });
      return;
    }

    const current = findActiveReservation(reservations, printerId, nowMin);
    if (current) {
      const mine = current.login === me.login;
      setNotif({
        title: 'Impression déjà affectée',
        message: mine
          ? 'Cette impression est déjà affectée à ton compte.'
          : `Cette impression est déjà affectée à ${current.firstName} ${current.lastName}.`,
        icon: mine ? 'check' : 'clock', tone: mine ? 'success' : 'warn',
      });
      return;
    }

    const startMin = Math.floor(nowMin);
    const durationMin = Math.max(5, Math.ceil(normalizeRemainingMinutes(tel)));
    const ok = await insertReservation({
      id: `res-live-${Date.now()}`,
      printerId,
      login: me.login,
      ...(bde ? BDE_IDENTITY : { firstName: me.firstName, lastName: me.lastName }),
      startMin,
      durationMin,
      project: tel.current_file || 'Impression en cours',
    });
    if (!ok) {
      setNotif({
        title: 'Affectation impossible',
        message: 'Impossible d\'enregistrer cette affectation pour le moment.',
        icon: 'close', tone: 'warn',
      });
      return;
    }
    setNotif({
      title: bde ? 'Impression affectée au BDE' : 'Impression affectée',
      message: `${printerById(printerId).name} · ${fmtTime(startMin)}–${fmtTime(startMin + durationMin)} (${fmtDuration(durationMin)})`,
      icon: 'check', tone: 'success',
    });
  };

  // startMin : créneau cliqué sur la frise (sinon le premier créneau libre est proposé).
  const openReserve = (printerId, startMin = null) => {
    setReserveDefaultPrinter(printerId);
    setReserveDefaultStart(startMin);
    setReserveModalOpen(true);
  };

  const handleDeleteAllReservations = async () => {
    if (reservations.length === 0) return;
    if (!window.confirm(`Supprimer toutes les réservations (${reservations.length}) ?`)) return;

    const results = await Promise.all(reservations.map(r => deleteReservation(r.id)));
    await reloadReservations();
    const failed = results.filter(ok => !ok).length;
    setNotif(failed
      ? { title: 'Suppression incomplète', message: `${failed} réservation(s) n'ont pas pu être supprimées.`, icon: 'close', tone: 'warn' }
      : { title: 'Réservations supprimées', message: 'Toutes les réservations ont été effacées.', icon: 'trash', tone: 'success' });
  };

  // ── Écrans plein cadre ──────────────────────────────────────────────────

  if (IS_KIOSK) {
    return (
      <KioskView reservations={reservationsForDisplay} loading={loadingReservations} maintenanceMap={maintenanceMap} wsStatus={wsStatus} telemetryMap={telemetryMap} />
    );
  }

  if (authLoading && !isPublicCameraRoute) {
    return (
      <div className="splash" role="status">
        <img src="/icon.svg" alt="" />
        Chargement…
      </div>
    );
  }

  if (!me && !isPublicCameraRoute) {
    return <LoginScreen />;
  }

  // ── Application principale ──────────────────────────────────────────────

  const printerStatus = Object.fromEntries(
    PRINTERS.map(p => [p.id, mergePrinterStatus(
      computePrinterStatus(reservationsForDisplay, p.id),
      telemetryMap[p.id]
    )])
  );
  const activeCameraPrinters = PRINTERS.filter(p =>
    !maintenanceMap[p.id] &&
    isPrintingState(printerStatus[p.id].state) &&
    isPrintingState(telemetryMap[p.id]?.state)
  );

  const myUpcomingCount = me ? reservationsForDisplay.filter(r => r.login === me.login && r.startMin + r.durationMin > 0).length : 0;

  const goTo = (view) => navigate(view === 'camera' ? ROUTES.camera : ROUTES.home);

  return (
    <div className="app">
      <AppHeader
        me={me}
        activeView={activeView}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        myUpcomingCount={myUpcomingCount}
        onOpenStats={() => setStatsOpen(true)}
        onOpenMyReservations={() => setMyResOpen(true)}
        onNavigate={goTo}
        onOpenAdmin={() => setAdminPanelOpen(true)}
        onReserve={openReserve}
        onLogout={handleLogout}
        onOpenInstall={() => setInstallOpen(true)}
        themePref={themePref}
        onThemeChange={setThemePref}
        wsStatus={wsStatus}
        push={push}
      />

      <main className="page">
        <div className="page-head">
          <div>
            <h1 className="page-head__title">
              {activeView === 'camera' ? 'Caméras en direct' : 'Planning des imprimantes'}
            </h1>
            <p className="page-head__sub">
              {activeView === 'camera'
                ? `${activeCameraPrinters.length} imprimante${activeCameraPrinters.length > 1 ? 's' : ''} en cours d'impression. Les images se rafraîchissent toutes seules.`
                : 'Touche un créneau libre pour réserver, ou le nom d\'une imprimante pour voir le détail.'}
            </p>
          </div>
        </div>

        {activeView === 'dashboard' && me && (
          <div className="page-search">
            <SearchField value={searchQuery} onChange={setSearchQuery} block />
          </div>
        )}

        {activeView === 'dashboard' ? (
          <DashboardView
            display={display}
            printerStatus={printerStatus}
            reservations={reservationsForDisplay}
            me={me}
            maintenanceMap={maintenanceMap}
            telemetryMap={telemetryMap}
            onSlotClick={(printerId, startMin) => openReserve(printerId, startMin)}
            onPrinterClick={setDetailPrinterId}
            onReserveClick={openReserve}
            onCancel={handleCancel}
            onClaim={me ? setClaimPrinterId : undefined}
            searchQuery={searchQuery}
          />
        ) : (
          <CameraView
            printers={activeCameraPrinters}
            telemetryMap={cameraTelemetryMap}
            printerStatus={printerStatus}
            selectedPrinterId={cameraFocusId}
            onSelectPrinter={setCameraFocusId}
            onClearSelection={() => setCameraFocusId(null)}
          />
        )}
      </main>

      {me && (
        <TabBar
          activeView={activeView}
          onNavigate={goTo}
          onReserve={openReserve}
          onOpenMyReservations={() => setMyResOpen(true)}
          onOpenStats={() => setStatsOpen(true)}
          myUpcomingCount={myUpcomingCount}
        />
      )}

      {me && (
        <>
          <ReserveModal
            open={reserveModalOpen}
            onClose={() => setReserveModalOpen(false)}
            onConfirm={handleReserve}
            defaultPrinterId={reserveDefaultPrinter}
            defaultStartMin={reserveDefaultStart}
            reservations={reservationsForDisplay}
            slotSize={display.slotSize}
            reservationCount24h={myReservationCount24h}
            reservationLimit={RESERVATION_LIMIT_24H}
            canBookAsBde={!!me.isAdmin}
          />

          <MyReservationsPanel
            push={push}
            open={myResOpen}
            onClose={() => setMyResOpen(false)}
            reservations={reservations}
            me={me}
            onCancel={handleCancel}
          />

          <ClaimPrintModal
            printerId={claimPrinterId}
            slot={reservationsForDisplay.find(r => r.isUnassigned && r.printerId === claimPrinterId) || null}
            telemetry={claimPrinterId ? (telemetryMap[claimPrinterId] || null) : null}
            me={me}
            onClose={() => setClaimPrinterId(null)}
            onClaim={handleClaimRunningPrint}
          />

          <PrinterDetailPanel
            open={!!detailPrinterId}
            printerId={detailPrinterId}
            onClose={() => setDetailPrinterId(null)}
            reservations={reservationsForDisplay}
            me={me}
            onReserve={(id) => { setDetailPrinterId(null); openReserve(id); }}
            onCancel={handleCancel}
            telemetry={detailPrinterId ? (telemetryMap[detailPrinterId] || null) : null}
            maintenance={detailPrinterId ? (maintenanceMap[detailPrinterId] || null) : null}
            onClaimRunningPrint={handleClaimRunningPrint}
          />
        </>
      )}

      {me?.isAdmin && adminPanelOpen && (
        <AdminOverlay
          key={me.login}
          onClose={() => setAdminPanelOpen(false)}
          reservations={reservations}
          me={me}
          maintenanceMap={maintenanceMap}
          telemetryMap={telemetryMap}
          onMaintenanceChange={refreshMaintenance}
          onReservationDeleted={(id) => setReservations(prev => prev.filter(r => r.id !== id))}
          onDeleteAllReservations={handleDeleteAllReservations}
          onPrinterCommand={(printerId, cmd) => setTelemetryMap(prev => applyPrinterCommand(prev, printerId, cmd))}
        />
      )}

      <StatsPanel
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
        reservations={reservations}
      />

      <InstallAppModal open={installOpen} onClose={() => setInstallOpen(false)} />

      <NotificationToast notif={notif} onClose={closeNotif} />
    </div>
  );
}
