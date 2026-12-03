// Abonnements Web Push : un par appareil, rattaché au compte connecté.
import { deleteRows, logDbError, supabase } from './client.js';

export async function savePushSubscription(subscription, login) {
  const json = subscription.toJSON();
  const { error } = await supabase.from('qp_push_subscriptions').upsert({
    endpoint: json.endpoint,
    login,
    p256dh: json.keys?.p256dh,
    auth: json.keys?.auth,
    user_agent: navigator.userAgent.slice(0, 200),
    updated_at: new Date().toISOString(),
  });
  if (error) logDbError('savePushSubscription', error);
  return !error;
}

export async function deletePushSubscription(endpoint) {
  return deleteRows('deletePushSubscription', supabase.from('qp_push_subscriptions').delete().eq('endpoint', endpoint));
}
