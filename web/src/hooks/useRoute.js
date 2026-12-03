import React from 'react';

/** Mini-routeur basé sur l'History API. */
export function useRoute() {
  const [pathname, setPathname] = React.useState(window.location.pathname || '/');

  React.useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname || '/');
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = React.useCallback((path) => {
    if (window.location.pathname === path) return;
    window.history.pushState({}, '', path);
    setPathname(path);
  }, []);

  return { pathname, navigate };
}
