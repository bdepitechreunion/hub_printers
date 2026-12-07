// Imprimantes : commandes, notes, télémétrie, caméra.
import { deleteRows, logDbError, supabase } from './client.js';

// ── Commandes imprimante ───────────────────────────────────────────────────────

export async function sendPrinterCommand(printerId, command) {
  const { error } = await supabase
    .from('qp_printer_commands')
    .insert({ printer_id: printerId, command });
  if (error) { logDbError('sendPrinterCommand', error); return false; }
  return true;
}

// ── Printer notes ──────────────────────────────────────────────────────────

export async function loadPrinterNotes(printerId) {
  const { data, error } = await supabase
    .from('qp_printer_notes')
    .select('*')
    .eq('printer_id', printerId)
    .order('created_at', { ascending: false })
    .limit(5);
  if (error) { logDbError('loadPrinterNotes', error); return []; }
  return data || [];
}

export async function addPrinterNote(printerId, content, me) {
  const id = `note-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const { error } = await supabase.from('qp_printer_notes').insert({
    id, printer_id: printerId, content,
    author_login: me.login,
    author_name: `${me.firstName} ${me.lastName}`,
  });
  if (error) { logDbError('addPrinterNote', error); return false; }
  return true;
}

export async function deletePrinterNote(id) {
  return deleteRows('deletePrinterNote', supabase.from('qp_printer_notes').delete().eq('id', id));
}

// ── Télémétrie Bambu Lab ───────────────────────────────────────────────────

export async function loadPrinterTelemetry() {
  const { data, error } = await supabase
    .from('qp_printer_telemetry')
    .select('printer_id,state,progress,remaining_min,current_file,layer_current,layer_total,nozzle_temp,bed_temp,chamber_temp,speed_level,error_code,current_stage,ams_colors,camera_version,thumbnail_version,updated_at');
  if (error) { logDbError('loadPrinterTelemetry', error); return {}; }
  return Object.fromEntries((data || []).map(r => [r.printer_id, r]));
}

export async function loadPrinterCameraTelemetry() {
  const { data, error } = await supabase
    .from('qp_printer_telemetry')
    .select('printer_id,state,camera_version,updated_at');
  if (error) { logDbError('loadPrinterCameraTelemetry', error); return {}; }
  return Object.fromEntries((data || []).map(r => [r.printer_id, r]));
}

export function getCameraUrl(printerId, cameraVersion) {
  if (!cameraVersion) return null;
  const { data } = supabase.storage
    .from('qp-cameras')
    .getPublicUrl(`${printerId}/latest.jpg`);
  return `${data.publicUrl}?v=${cameraVersion}`;
}

export function subscribeToPrinterTelemetry(onRefresh) {
  // Shared channel + callback registry to avoid calling `.on` on an already-subscribed
  // channel (Supabase realtime client forbids adding postgres_changes callbacks
  // after subscribe()). We create a single channel and forward events to
  // all registered listeners.
  if (!globalThis.__qpTelemetry) {
    globalThis.__qpTelemetry = { callbacks: new Set(), channel: null };
  }

  const registry = globalThis.__qpTelemetry;

  // ensure channel exists
  if (!registry.channel) {
    const name = `qp-telemetry-live-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    try {
      registry.channel = supabase
        .channel(name)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'qp_printer_telemetry' }, () => {
          registry.callbacks.forEach(cb => {
            try { cb(); } catch (e) { console.error('telemetry callback error:', e); }
          });
        })
        .subscribe();
    } catch (e) {
      // In some dev/HMR scenarios the client returns an already-subscribed channel
      // and calling `.on` will throw. Fall back to polling to keep UI functional.
      console.warn('subscribeToPrinterTelemetry: realtime channel setup failed, falling back to polling -', e.message);
      if (!registry.pollers) registry.pollers = new Map();
      const id = setInterval(() => registry.callbacks.forEach(cb => { try { cb(); } catch { /* callback isolé */ } }), 15_000);
      registry.pollers.set(name, id);
    }
  }

  registry.callbacks.add(onRefresh);

  return {
    unsubscribe: () => {
      registry.callbacks.delete(onRefresh);
      if (registry.callbacks.size === 0 && registry.channel) {
        try { registry.channel.unsubscribe(); } catch { /* déjà fermé */ }
        registry.channel = null;
      }
    }
  };
}

// ── Accès réseau (admin uniquement, via RLS) ───────────────────────────────

export async function loadPrinterNetwork() {
  const { data, error } = await supabase
    .from('qp_printer_network')
    .select('printer_id,serial,ip,access_code,updated_at');
  if (error) { logDbError('loadPrinterNetwork', error); return {}; }
  return Object.fromEntries((data || []).map(r => [r.printer_id, r]));
}

export function getThumbnailUrl(printerId, thumbnailVersion) {
  if (!thumbnailVersion) return null;
  const { data } = supabase.storage
    .from('qp-cameras')
    .getPublicUrl(`${printerId}/thumbnail.png`);
  return `${data.publicUrl}?v=${thumbnailVersion}`;
}
