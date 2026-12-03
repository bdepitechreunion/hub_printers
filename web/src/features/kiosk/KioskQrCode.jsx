import React from 'react';
import QRCode from 'qrcode';

/** QR code vers le site (même domaine que le kiosque), pour que les étudiants réservent depuis leur téléphone. */
export function KioskQrCode({ size = 'clamp(84px, 6.2vw, 132px)' }) {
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
    <div className="kiosk-qr">
      <div className="kiosk-qr__text">
        <div className="kiosk-qr__title">Réserve ton créneau</div>
        <div className="kiosk-qr__sub">
          Scanne ou va sur <strong>{window.location.host}</strong>
        </div>
      </div>
      <div
        className="kiosk-qr__code"
        role="img"
        aria-label={`QR code vers ${url}`}
        style={{ '--qr': typeof size === 'number' ? `${size}px` : size }}
        // SVG généré localement par la lib qrcode à partir de l'URL du site.
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
}
