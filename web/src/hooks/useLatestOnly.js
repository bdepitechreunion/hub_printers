import React from 'react';

/**
 * Les refresh realtime (postgres_changes) peuvent se déclencher plus vite que
 * l'aller-retour réseau du fetch qu'ils lancent. Sans garde, une requête plus
 * ancienne qui résout après une plus récente écrase des données fraîches avec
 * des données obsolètes (une progression qui recule puis « rattrape »).
 *
 * Renvoie `apply(promise)` : seule la dernière promesse émise met à jour l'état.
 */
export function useLatestOnly(setter) {
  const ref = React.useRef(null);
  if (!ref.current) {
    let seq = 0;
    ref.current = (promise) => {
      const id = ++seq;
      return promise.then(data => {
        if (id === seq) setter(data);
        return data;
      });
    };
  }
  return ref.current;
}
