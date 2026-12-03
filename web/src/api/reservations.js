// Réservations : CRUD + realtime.
import { deleteRows, logDbError, supabase } from './client.js';
import { NOW_FIXED } from '../lib/time.js';

// ── Reservations ───────────────────────────────────────────────────────────

function dbToReservation(row) {
  const startMin = Math.round(
    (new Date(row.start_at).getTime() - NOW_FIXED.getTime()) / 60_000
  );
  const durationMin = Math.round(
    (new Date(row.end_at).getTime() - new Date(row.start_at).getTime()) / 60_000
  );
  return {
    id: row.id,
    printerId: row.printer_id,
    login: row.login,
    firstName: row.first_name,
    lastName: row.last_name,
    startMin,
    durationMin,
    project: row.project,
  };
}

export async function loadReservations() {
  const { data, error } = await supabase
    .from('qp_reservations')
    .select('*')
    .order('start_at');
  if (error) { logDbError('loadReservations', error); return []; }
  return (data || []).map(dbToReservation);
}

export async function addReservation(r) {
  const startAt = new Date(NOW_FIXED.getTime() + r.startMin * 60_000).toISOString();
  const endAt   = new Date(NOW_FIXED.getTime() + (r.startMin + r.durationMin) * 60_000).toISOString();
  const { error } = await supabase.from('qp_reservations').insert({
    id: r.id, printer_id: r.printerId,
    login: r.login, first_name: r.firstName, last_name: r.lastName,
    start_at: startAt, end_at: endAt, project: r.project,
  });
  if (error) logDbError('addReservation', error);
  return !error;
}

export async function deleteReservation(id) {
  return deleteRows('deleteReservation', supabase.from('qp_reservations').delete().eq('id', id));
}

export function subscribeToReservations(onRefresh, onStatus) {
  return supabase
    .channel('qp-reservations-live')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'qp_reservations' }, onRefresh)
    .subscribe(onStatus ?? (() => {}));
}
