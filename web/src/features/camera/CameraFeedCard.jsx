import React from 'react';
import { getCameraUrl } from '../../api/printers.js';
import { fmtRelativeFuture } from '../../lib/time.js';
import { Icon } from '../../components/Icon.jsx';
import { StatePill } from '../../components/StatePill.jsx';

/** Garde l'image précédente affichée tant que la nouvelle n'est pas chargée (pas de clignotement). */
function BufferedCameraImage({ src, alt }) {
  const [displaySrc, setDisplaySrc] = React.useState(src || '');
  const lastLoadedSrc = React.useRef(src || '');

  React.useEffect(() => {
    if (!src) {
      lastLoadedSrc.current = '';
      setDisplaySrc('');
      return;
    }

    if (src === lastLoadedSrc.current) return;

    const image = new window.Image();
    let cancelled = false;

    image.decoding = 'async';
    image.onload = () => {
      if (cancelled) return;
      lastLoadedSrc.current = src;
      setDisplaySrc(src);
    };
    image.onerror = () => {
      if (cancelled) return;
      if (!displaySrc) setDisplaySrc('');
    };
    image.src = src;

    return () => {
      cancelled = true;
    };
  }, [src, displaySrc]);

  return (
    <div className="cam__media">
      {displaySrc ? (
        <img src={displaySrc} alt={alt} decoding="async" />
      ) : (
        <div className="cam__empty"><Icon name="camera" size={28} />Image indisponible</div>
      )}
    </div>
  );
}

export function CameraFeedCard({ printer, telemetry, status, focused = false, onSelect }) {
  const src = getCameraUrl(printer.id, telemetry?.camera_version) ?? '';
  const state = status?.state || 'available';
  const paused = state === 'paused';
  const pct = status?.progress != null ? Math.round(status.progress * 100) : null;
  const Tag = onSelect ? 'button' : 'div';

  return (
    <Tag
      type={onSelect ? 'button' : undefined}
      className={`cam${focused ? ' cam--focus' : ''}`}
      onClick={onSelect ? () => onSelect(printer.id) : undefined}
      aria-label={onSelect ? `Agrandir la caméra de ${printer.name}` : undefined}
    >
      <BufferedCameraImage src={src} alt={`Caméra ${printer.name}`} />
      <div className="cam__shade" />
      <span className="cam__live"><span className="dot dot--pulse" />Direct</span>
      <div className="cam__info">
        <div className="cam__row">
          <div style={{ minWidth: 0 }}>
            <div className="cam__name">{printer.name}</div>
            <div className="cam__sub">
              {paused ? 'En pause' : status?.etaMin != null ? `Fin dans ${fmtRelativeFuture(status.etaMin)}` : 'En impression'}
            </div>
          </div>
          {pct != null && !paused ? <span className="cam__pct">{pct}%</span> : <StatePill state={state} compact />}
        </div>
        {pct != null && (
          <div className="progress"><div className="progress__bar" style={{ width: `${pct}%` }} /></div>
        )}
      </div>
    </Tag>
  );
}
