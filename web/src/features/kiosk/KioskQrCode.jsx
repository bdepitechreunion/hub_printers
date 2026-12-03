import React from 'react';
import QRCode from 'qrcode';

/** QR code vers le site (même domaine que le kiosque), pour que les étudiants réservent depuis leur téléphone. */
export function KioskQrCode({ size = 92 }) {
  const url = window.location.origin + '/';
  const [svg, setSvg] = React.useState('');

  React.useEffect(() => {
    let alive = true;
    QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#0c0b16', light: '#ffffff' } })
      .then(s => { if (alive) setSvg(s); })
      .catch(() => {});
    return () => { alive = false; };
  }, [url]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: '#f5f5f7' }}>Réserve ton créneau</div>
        <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.5)', marginTop: 3 }}>
          Scanne ou va sur <span style={{ color: '#f5f5f7', fontWeight: 500 }}>{window.location.host}</span>
        </div>
      </div>
      <div
        aria-label={`QR code vers ${url}`}
        style={{ width: size, height: size, padding: 7, background: '#fff', borderRadius: 12, boxSizing: 'content-box', flexShrink: 0 }}
        // SVG généré localement par la lib qrcode à partir de l'URL du site.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
}
