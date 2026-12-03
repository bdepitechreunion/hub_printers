import React from 'react';
import {
  loadPrinterTelemetry, loadPrinterCameraTelemetry, subscribeToPrinterTelemetry,
} from '../api/printers.js';
import { useLatestOnly } from './useLatestOnly.js';

/** Télémétrie Bambu Lab complète, poussée par le bridge Python. */
export function usePrinterTelemetry() {
  const [telemetryMap, setTelemetryMap] = React.useState({});
  const applyTelemetry = useLatestOnly(setTelemetryMap);

  React.useEffect(() => {
    const refresh = () => applyTelemetry(loadPrinterTelemetry());
    refresh();
    const channel = subscribeToPrinterTelemetry(refresh);
    return () => channel.unsubscribe();
  }, [applyTelemetry]);

  return { telemetryMap, setTelemetryMap };
}

/** Télémétrie allégée (version caméra), chargée uniquement quand `enabled`. */
export function useCameraTelemetry(enabled) {
  const [cameraTelemetryMap, setCameraTelemetryMap] = React.useState({});
  const applyCameraTelemetry = useLatestOnly(setCameraTelemetryMap);

  React.useEffect(() => {
    if (!enabled) {
      setCameraTelemetryMap({});
      return;
    }
    const refresh = () => applyCameraTelemetry(loadPrinterCameraTelemetry());
    refresh();
    const channel = subscribeToPrinterTelemetry(refresh);
    return () => channel.unsubscribe();
  }, [enabled, applyCameraTelemetry]);

  return cameraTelemetryMap;
}
