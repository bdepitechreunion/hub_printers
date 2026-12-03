import React from 'react';

const LABELS = {
  connected: 'Temps réel',
  error: 'Hors ligne',
  connecting: 'Connexion…',
};

/** État discret de la connexion temps réel : une pastille et un libellé court. */
export function LiveStatus({ status = 'connecting', hideLabelOnMobile = false }) {
  const [flash, setFlash] = React.useState(false);
  const prevStatus = React.useRef(status);

  React.useEffect(() => {
    if (prevStatus.current !== 'connected' && status === 'connected') {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 800);
      prevStatus.current = status;
      return () => clearTimeout(t);
    }
    prevStatus.current = status;
  }, [status]);

  const key = LABELS[status] ? status : 'connecting';
  return (
    <span
      className={`live-status live-status--${key}${flash ? ' live-status--flash' : ''}${hideLabelOnMobile ? ' live-status--compact' : ''}`}
      role="status"
      title={`Synchronisation : ${LABELS[key]}`}
    >
      <span className="live-status__dot" aria-hidden="true" />
      <span className="live-status__label">{LABELS[key]}</span>
    </span>
  );
}
