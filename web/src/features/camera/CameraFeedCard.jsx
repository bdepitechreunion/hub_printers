import React from 'react';
import { getCameraUrl } from '../../api/printers.js';
import { StatePill } from '../../components/StatePill.jsx';

function BufferedCameraImage({ src, alt, fullscreen, sub, dark }) {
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

  const minHeight = fullscreen ? 'min(72vh, 920px)' : 240;
  const aspectRatio = fullscreen ? '16 / 9' : '4 / 3';

  return (
    <div style={{ position: 'relative', width: '100%', minHeight, aspectRatio, background: dark ? '#050505' : '#111' }}>
      {displaySrc ? (
        <img
          src={displaySrc}
          alt={alt}
          decoding="async"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
            background: dark ? '#050505' : '#111',
          }}
        />
      ) : (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: sub, padding: 24 }}>
          Image indisponible
        </div>
      )}
    </div>
  );
}

export function CameraFeedCard({ printer, telemetry, printerStatus, fullscreen = false, dark, border, fg, sub, onSelectPrinter, onClearSelection, canSelect = false, multiplePrinters = false }) {
  const src = getCameraUrl(printer.id, telemetry?.camera_version) ?? '';

  return (
    <div
      onClick={() => canSelect && !fullscreen && onSelectPrinter(printer.id)}
      style={{
        width: '100%',
        border: `0.5px solid ${border}`,
        borderRadius: fullscreen ? 24 : 18,
        overflow: 'hidden',
        background: dark ? '#121212' : '#fff',
        color: fg,
        padding: 0,
        cursor: canSelect && !fullscreen ? 'pointer' : 'default',
        boxShadow: fullscreen ? '0 24px 80px rgba(0,0,0,0.3)' : 'none',
        position: 'relative',
        textAlign: 'left',
      }}
    >
      <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(180deg, rgba(0,0,0,0.0), rgba(0,0,0,0.55))', pointerEvents: 'none', zIndex: 1 }} />
      <BufferedCameraImage src={src} alt={`Caméra ${printer.name}`} fullscreen={fullscreen} sub={sub} dark={dark} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 2, padding: fullscreen ? '18px 20px' : '14px 16px', display: 'flex', alignItems: 'end', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontSize: fullscreen ? 26 : 16, fontWeight: 800, letterSpacing: '-0.01em' }}>{printer.name}</div>
          <div style={{ fontSize: fullscreen ? 13 : 11.5, color: 'rgba(255,255,255,0.72)', marginTop: 2 }}>
            {printerStatus[printer.id]?.state === 'paused' ? 'En pause' : 'En impression'}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'end', gap: 6 }}>
          <StatePill state={printerStatus[printer.id]?.state || 'available'} compact />
          {fullscreen && multiplePrinters && (
            <button
              onClick={(e) => { e.stopPropagation(); onClearSelection(); }}
              style={{
                border: `0.5px solid ${border}`,
                borderRadius: 999,
                background: 'rgba(255,255,255,0.14)',
                color: '#fff',
                padding: '6px 10px',
                fontSize: 11,
                cursor: 'pointer',
                backdropFilter: 'blur(10px)',
              }}
            >
              Retour à la mosaïque
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
