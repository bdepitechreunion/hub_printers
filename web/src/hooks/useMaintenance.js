import React from 'react';
import { loadMaintenance, subscribeToMaintenance } from '../api/maintenance.js';
import { useLatestOnly } from './useLatestOnly.js';

/** Maintenances indexées par printer_id - realtime + polling de secours (10s). */
export function useMaintenance() {
  const [maintenanceMap, setMaintenanceMap] = React.useState({});

  const applyMaintenance = useLatestOnly(rows =>
    setMaintenanceMap(Object.fromEntries(rows.map(r => [r.printer_id, r]))));
  const refresh = React.useCallback(() => applyMaintenance(loadMaintenance()), [applyMaintenance]);

  React.useEffect(() => {
    refresh();
    const channel = subscribeToMaintenance(refresh);
    const poll = setInterval(refresh, 300_000); // polling de secours (5 min)
    return () => { channel.unsubscribe(); clearInterval(poll); };
  }, [refresh]);

  return { maintenanceMap, refresh };
}
