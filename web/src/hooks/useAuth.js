import React from 'react';
import { getSessionUser, onAuthChange, logoutUser } from '../api/auth.js';

/** Session Supabase - persiste automatiquement entre les refreshs. */
export function useAuth() {
  const [me, setMe] = React.useState(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    getSessionUser().then(user => { setMe(user); setLoading(false); });
    return onAuthChange(user => { setMe(user); setLoading(false); });
  }, []);

  const logout = React.useCallback(async () => {
    await logoutUser();
    setMe(null);
  }, []);

  return { me, setMe, loading, logout };
}
