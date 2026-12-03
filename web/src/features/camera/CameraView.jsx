import { Btn } from '../../components/Button.jsx';
import { Icon } from '../../components/Icon.jsx';
import { CameraFeedCard } from './CameraFeedCard.jsx';
import './camera.css';

export function CameraView({ printers, telemetryMap, printerStatus, selectedPrinterId, onSelectPrinter, onClearSelection }) {
  const selected = printers.find(p => p.id === selectedPrinterId) || (printers.length === 1 ? printers[0] : null);
  const multiplePrinters = printers.length > 1;

  if (printers.length === 0) {
    return (
      <div className="card cam-empty-state">
        <div className="cam-empty-state__icon"><Icon name="camera" size={26} /></div>
        <h2>Aucune caméra active</h2>
        <p>
          Aucune imprimante n'envoie d'image pour le moment. Dès qu'une impression démarre,
          sa caméra apparaît ici automatiquement.
        </p>
      </div>
    );
  }

  if (selected) {
    const activeTelem = telemetryMap[selected.id];
    return (
      <div>
        {multiplePrinters && (
          <div className="cam-toolbar">
            <Btn variant="secondary" size="sm" icon="chevron-left" onClick={onClearSelection}>Toutes les caméras</Btn>
            <span className="muted" style={{ fontSize: 'var(--fs-xs)' }}>{printers.length} caméras actives</span>
          </div>
        )}
        <CameraFeedCard printer={selected} telemetry={activeTelem || null} status={printerStatus[selected.id]} focused />
        {activeTelem?.updated_at && (
          <div className="cam-meta">
            Image mise à jour à {new Date(activeTelem.updated_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="cam-grid">
      {printers.map(printer => (
        <CameraFeedCard
          key={printer.id}
          printer={printer}
          telemetry={telemetryMap[printer.id] || null}
          status={printerStatus[printer.id]}
          onSelect={onSelectPrinter}
        />
      ))}
    </div>
  );
}
