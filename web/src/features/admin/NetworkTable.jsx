import React from 'react';
import { loadPrinterNetwork } from '../../api/printers.js';
import { PRINTERS } from '../../lib/printers.js';

const REFRESH_MS = 30_000;

// Valeur copiable d'un clic ; le code d'accès reste masqué tant qu'on ne l'affiche pas.
function Field({ value, secret = false, label }) {
  const [shown, setShown] = React.useState(!secret);
  const [copied, setCopied] = React.useState(false);
  if (!value) return <span className="net__empty">-</span>;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* presse-papiers indisponible */ }
  };

  return (
    <span className="net__field">
      <code className="net__value">{shown ? value : '•'.repeat(Math.min(value.length, 8))}</code>
      {secret && (
        <button type="button" className="net__btn" onClick={() => setShown(s => !s)} aria-label={`${shown ? 'Masquer' : 'Afficher'} ${label}`}>
          {shown ? 'Masquer' : 'Afficher'}
        </button>
      )}
      <button type="button" className="net__btn" onClick={copy} aria-label={`Copier ${label}`}>
        {copied ? 'Copié' : 'Copier'}
      </button>
    </span>
  );
}

export function NetworkTable() {
  const [network, setNetwork] = React.useState(null);

  React.useEffect(() => {
    let alive = true;
    const refresh = () => loadPrinterNetwork().then(n => { if (alive) setNetwork(n); });
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => { alive = false; clearInterval(id); };
  }, []);

  return (
    <div className="card net" role="table" aria-label="Accès réseau des imprimantes">
      <div className="net__row net__head" role="row">
        <span role="columnheader">Imprimante</span>
        <span role="columnheader">Adresse IP</span>
        <span role="columnheader">Code d'accès</span>
        <span role="columnheader">N° de série</span>
      </div>
      {PRINTERS.map(printer => {
        const row = network?.[printer.id];
        return (
          <div key={printer.id} className="net__row" role="row" style={{ '--hue': printer.hue }}>
            <span className="net__name" role="cell">
              <span className="printer-swatch" />
              <span>
                <strong>{printer.name}</strong>
                <small>{printer.model}</small>
              </span>
            </span>
            <span role="cell" data-label="IP">
              {network === null ? <span className="net__empty">…</span>
                : row?.ip ? <Field value={row.ip} label={`l'IP de ${printer.name}`} />
                : <span className="net__empty">non vue sur le réseau</span>}
            </span>
            <span role="cell" data-label="Code">
              <Field value={row?.access_code} secret label={`le code d'accès de ${printer.name}`} />
            </span>
            <span role="cell" data-label="SN">
              <Field value={row?.serial || printer.serial} label={`le numéro de série de ${printer.name}`} />
            </span>
          </div>
        );
      })}
    </div>
  );
}
