// Client Supabase partagé + log d'erreurs DB.
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
);

/**
 * Un delete refusé par le RLS ne renvoie pas d'erreur, seulement 0 ligne :
 * on demande les lignes supprimées pour savoir si ça a vraiment marché.
 */
export async function deleteRows(label, query) {
  const { data, error } = await query.select();
  if (error) { logDbError(label, error); return false; }
  if (!data?.length) { console.warn(`${label}: aucune ligne supprimée (droits insuffisants ?)`); return false; }
  return true;
}

export function logDbError(label, error) {
  if (!error) return;
  const msg = (error && error.message) ? error.message : String(error);
  if (msg.includes('Could not find the table')) return; // supabase schema cache missing table - ignore
  console.error(`${label}:`, msg);
}
