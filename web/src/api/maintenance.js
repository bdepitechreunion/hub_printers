// Maintenance des imprimantes.
import { deleteRows, logDbError, supabase } from './client.js';

// ── Maintenance ────────────────────────────────────────────────────────────

export async function loadMaintenance() {
  const { data, error } = await supabase.from('qp_maintenance').select('*');
  if (error) { logDbError('loadMaintenance', error); return []; }
  return data || [];
}

export async function setMaintenance(printerId, message, returnAt, me) {
  const { error } = await supabase.from('qp_maintenance').upsert({
    printer_id: printerId,
    message,
    return_at: returnAt || null,
    set_by: me.login,
  }, { onConflict: 'printer_id' });
  if (error) { logDbError('setMaintenance', error); return false; }
  return true;
}

export async function clearMaintenance(printerId) {
  return deleteRows('clearMaintenance', supabase.from('qp_maintenance').delete().eq('printer_id', printerId));
}

export function subscribeToMaintenance(onRefresh) {
  return supabase
    .channel('qp-maintenance-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'qp_maintenance' }, onRefresh)
    .subscribe();
}
