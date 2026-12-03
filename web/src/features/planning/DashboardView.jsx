import { PRINTERS } from '../../lib/printers.js';
import { PrinterCard } from './PrinterCard.jsx';

export function DashboardView({ display, printerStatus, reservations, me, maintenanceMap, telemetryMap, onSlotClick, onPrinterClick, onReserveClick, onCancel, searchQuery }) {
  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(5, minmax(200px, 1fr))',
      gap: 14,
    }}>
      {PRINTERS.map(p => (
        <div key={p.id}>
          <PrinterCardWithHeader
            printer={p}
            status={printerStatus[p.id]}
            reservations={reservations}
            allReservations={reservations}
            me={me}
            maintenance={maintenanceMap[p.id] || null}
            telemetry={telemetryMap[p.id] || null}
            onSlotClick={(printerId) => onSlotClick(printerId)}
            onReserve={onReserveClick}
            onCancel={onCancel}
            onPrinterClick={onPrinterClick}
            slotSize={display.slotSize}
            density={display.density}
            dark={display.dark}
            searchQuery={searchQuery}
            hourSpan={display.hourSpan}
          />
        </div>
      ))}
    </div>
  );
}

function PrinterCardWithHeader(props) {
  return (
    <div style={{ cursor: 'default' }}>
      <div onClick={() => props.onPrinterClick(props.printer.id)} style={{ cursor: 'pointer' }}>
        <PrinterCard {...props} onReserve={(id) => { props.onReserve(id); }} />
      </div>
    </div>
  );
}
