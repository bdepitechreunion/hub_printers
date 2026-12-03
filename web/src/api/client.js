// Client Supabase partagé + log d'erreurs DB.
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  // PKCE : le retour OAuth passe par ?code=…, retiré proprement de l'URL
  // (le flux implicite laisse un « # » vide à la fin de l'adresse).
  { auth: { flowType: 'pkce' } }
);

// Secours : retire un « # » vide resté en fin d'URL après la connexion.
supabase.auth.onAuthStateChange(() => {
  if (window.location.href.endsWith('#')) {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
});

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
