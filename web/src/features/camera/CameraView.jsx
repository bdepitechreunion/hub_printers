import { CameraFeedCard } from './CameraFeedCard.jsx';
import { theme } from '../../lib/theme.js';

export function CameraView({ printers, telemetryMap, printerStatus, selectedPrinterId, onSelectPrinter, onClearSelection, dark }) {
  const bg = dark ? '#0a0a0a' : '#f4f4f5';
  const fg = theme(dark).fg;
  const sub = theme(dark).sub;
  const border = dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';

  const selected = printers.find(p => p.id === selectedPrinterId) || (printers.length === 1 ? printers[0] : null);
  const activeTelem = selected ? telemetryMap[selected.id] : null;
  const multiplePrinters = printers.length > 1;

  if (printers.length === 0) {
    return (
      <div style={{ minHeight: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: bg, color: fg, padding: 24 }}>
        <div style={{ maxWidth: 520, width: '100%', textAlign: 'center', border: `0.5px solid ${border}`, borderRadius: 20, padding: 28, background: dark ? '#111' : '#fff' }}>
          <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Aucune caméra active</div>
          <div style={{ fontSize: 13, color: sub, lineHeight: 1.5 }}>
            Aucune imprimante n’envoie de snapshot caméra pour le moment. Dès qu’une impression démarre, les caméras actives apparaissent ici.
          </div>
        </div>
      </div>
    );
  }

  if (selected || printers.length === 1) {
    const printer = selected || printers[0];
    return (
      <div style={{ minHeight: '100%', background: bg, padding: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div>
            <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>Mosaïque</div>
            <div style={{ fontSize: 12.5, color: sub, marginTop: 3 }}>{printers.length} caméra{multiplePrinters ? 's' : ''} active{multiplePrinters ? 's' : ''}</div>
          </div>
          {multiplePrinters && (
            <button
              onClick={onClearSelection}
              style={{
                border: `0.5px solid ${border}`,
                borderRadius: 999,
                background: dark ? '#111' : '#fff',
                color: fg,
                padding: '8px 12px',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Voir la mosaïque
            </button>
          )}
        </div>
        <CameraFeedCard
          printer={printer}
          telemetry={telemetryMap[printer.id] || null}
          printerStatus={printerStatus}
          fullscreen
          dark={dark}
          border={border}
          fg={fg}
          sub={sub}
          onClearSelection={onClearSelection}
          multiplePrinters={multiplePrinters}
        />
        {activeTelem?.updated_at && (
          <div style={{ marginTop: 10, fontSize: 11.5, color: sub }}>
            Snapshot mis à jour {new Date(activeTelem.updated_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100%', background: bg, color: fg, padding: 18 }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: '-0.02em' }}>Mosaïque</div>
        <div style={{ fontSize: 12.5, color: sub, marginTop: 3 }}>{printers.length} caméras actives</div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(3, printers.length)}, minmax(0, 1fr))`, gap: 14 }}>
        {printers.map(printer => (
          <CameraFeedCard
            key={printer.id}
            printer={printer}
            telemetry={telemetryMap[printer.id] || null}
            printerStatus={printerStatus}
            dark={dark}
            border={border}
            fg={fg}
            sub={sub}
            onSelectPrinter={onSelectPrinter}
            canSelect={multiplePrinters}
            multiplePrinters={multiplePrinters}
          />
        ))}
      </div>
    </div>
  );
}
