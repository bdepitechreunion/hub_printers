import React from 'react';
import { PRINTERS } from '../../lib/printers.js';
import { StatusDot } from '../../components/StatePill.jsx';
import { PrinterCard } from './PrinterCard.jsx';
import './planning.css';

export function DashboardView({ display, printerStatus, reservations, me, maintenanceMap, telemetryMap, onSlotClick, onPrinterClick, onReserveClick, onCancel, onClaim, searchQuery }) {
  const gridRef = React.useRef(null);
  const [visibleId, setVisibleId] = React.useState(PRINTERS[0].id);

  // Sur mobile / tablette, la grille défile horizontalement : on suit la carte visible.
  React.useEffect(() => {
    const grid = gridRef.current;
    if (!grid || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      const best = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (best) setVisibleId(best.target.dataset.printerId);
    }, { root: grid, threshold: [0.55, 0.8] });
    grid.querySelectorAll('[data-printer-id]').forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);

  const jumpTo = (id) => {
    const el = gridRef.current?.querySelector(`[data-printer-id="${id}"]`);
    if (!el) return;
    gridRef.current.scrollTo({ left: el.offsetLeft - gridRef.current.offsetLeft - parseFloat(getComputedStyle(gridRef.current).paddingLeft || 0), behavior: 'smooth' });
    setVisibleId(id);
  };

  return (
    <>
      <div className="printer-jump" role="toolbar" aria-label="Aller à une imprimante">
        {PRINTERS.map(p => (
          <button key={p.id} type="button" className="printer-jump__btn" aria-pressed={visibleId === p.id} onClick={() => jumpTo(p.id)}>
            <StatusDot state={maintenanceMap[p.id] ? 'maintenance' : printerStatus[p.id]?.state} />
            {p.name}
          </button>
        ))}
      </div>

      <div className="printer-grid" ref={gridRef}>
        {PRINTERS.map(p => (
          <div key={p.id} data-printer-id={p.id}>
            <PrinterCard
              printer={p}
              status={printerStatus[p.id]}
              reservations={reservations}
              allReservations={reservations}
              me={me}
              maintenance={maintenanceMap[p.id] || null}
              telemetry={telemetryMap[p.id] || null}
              onSlotClick={(printerId, startMin) => onSlotClick(printerId, startMin)}
              onReserve={onReserveClick}
              onOpenDetail={() => onPrinterClick(p.id)}
              onCancel={onCancel}
              onClaim={onClaim}
              slotSize={display.slotSize}
              density={display.density}
              searchQuery={searchQuery}
              hourSpan={display.hourSpan}
            />
          </div>
        ))}
      </div>
    </>
  );
}
