// Authentification Supabase : GitHub OAuth (comptes @epitech.eu uniquement).
//
// La restriction est appliquée côté serveur (supabase/schema.sql) :
//   - hook « Before User Created » : refuse la création d'un compte hors
//     @epitech.eu ou hors GitHub ;
//   - RLS : qp_current_email() vaut '' pour un compte hors @epitech.eu,
//     donc aucune écriture possible.
// Le contrôle ci-dessous ne fait que déconnecter proprement côté navigateur.
import { supabase } from './client.js';

const ADMIN_LOGIN = 'aurelien.loyer@epitech.eu';
const ALLOWED_DOMAIN = '@epitech.eu';

export const NOT_EPITECH_ERROR =
  'Seules les adresses @epitech.eu sont acceptées. Mets ton adresse Epitech en email principal sur GitHub (Settings → Emails).';

const isEpitechEmail = (email) => !!email && email.toLowerCase().endsWith(ALLOWED_DOMAIN);

function nameFromLogin(login) {
  const [first = '', last = ''] = login.split('@')[0].split('.');
  const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
  return { firstName: cap(first) || 'Étudiant', lastName: cap(last) };
}

function supabaseUserToMe(user) {
  if (!user || !isEpitechEmail(user.email)) return null;
  const meta = user.user_metadata || {};
  const login = user.email.toLowerCase();
  const fallback = nameFromLogin(login);
  return {
    login,
    firstName: meta.first_name || fallback.firstName,
    lastName:  meta.last_name  || fallback.lastName,
    avatarUrl: meta.avatar_url || null,
    isAdmin:   login === ADMIN_LOGIN,
  };
}

// Session ouverte avec un compte hors Epitech (ne devrait pas arriver grâce au
// hook, mais on ne garde jamais une telle session dans le navigateur).
let rejectedSession = false;
async function resolveUser(user) {
  if (user && !isEpitechEmail(user.email)) {
    rejectedSession = true;
    await supabase.auth.signOut();
    return null;
  }
  return supabaseUserToMe(user);
}

// ── Session ────────────────────────────────────────────────────────────────

export async function getSessionUser() {
  const { data: { session } } = await supabase.auth.getSession();
  return resolveUser(session?.user ?? null);
}

// Appeler dans App au mount. Retourne une fonction de nettoyage.
export function onAuthChange(callback) {
  const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
    // Pas d'appel Supabase directement dans le callback (risque de blocage) :
    // on diffère la résolution.
    setTimeout(() => resolveUser(session?.user ?? null).then(callback), 0);
  });
  return () => subscription.unsubscribe();
}

/**
 * Erreur renvoyée par le retour OAuth (ex. compte refusé par le hook), lue dans
 * l'URL puis retirée de la barre d'adresse. null s'il n'y en a pas.
 */
export function takeAuthRedirectError() {
  if (rejectedSession) { rejectedSession = false; return NOT_EPITECH_ERROR; }
  const { search, hash, pathname } = window.location;
  const params = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.replace(/^#/, ''));
  const raw = params.get('error_description') || hashParams.get('error_description')
    || params.get('error') || hashParams.get('error');
  if (!raw) return null;

  ['error', 'error_code', 'error_description'].forEach(k => params.delete(k));
  const rest = params.toString();
  window.history.replaceState(null, '', pathname + (rest ? `?${rest}` : ''));

  const msg = raw.replace(/\+/g, ' ');
  if (/epitech|domain|not allowed|403/i.test(msg)) return NOT_EPITECH_ERROR;
  return `Connexion GitHub refusée : ${msg}`;
}

// ── Connexion ──────────────────────────────────────────────────────────────

export async function loginWithGitHub() {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'github',
    options: {
      redirectTo: window.location.origin + window.location.pathname + window.location.search,
      scopes: 'read:user user:email',
    },
  });
  if (error) return { error: 'Impossible de lancer la connexion GitHub' };
  return {}; // le navigateur part sur github.com
}

// Comptes créés avant GitHub (email + mot de passe) : connexion seulement,
// plus d'inscription par ce moyen.
export async function loginWithPassword(login, password) {
  if (!isEpitechEmail(login.trim())) return { error: 'Utilise ton adresse @epitech.eu' };
  const { data, error } = await supabase.auth.signInWithPassword({ email: login.trim(), password });
  if (error) return { error: 'Email ou mot de passe incorrect' };
  return { user: await resolveUser(data.user) };
}

// ── Logout ─────────────────────────────────────────────────────────────────

export async function logoutUser() {
  await supabase.auth.signOut();
}
