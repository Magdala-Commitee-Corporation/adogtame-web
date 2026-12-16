import { useEffect, useState, useSyncExternalStore } from "react";
import { carga } from "../api/carga.ts";

/** Barra superior que aparece si hay peticiones en curso por más de 250 ms (evita parpadeos). */
export function IndicadorCarga() {
  const pendientes = useSyncExternalStore(carga.suscribir, carga.leer);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (pendientes === 0) return;
    const t = window.setTimeout(() => setVisible(true), 250);
    return () => {
      window.clearTimeout(t);
      setVisible(false);
    };
  }, [pendientes]);
  return (
    <div className="indicador-carga" role="status" aria-live="polite" data-activo={visible}>
      {visible && pendientes > 0 && (
        <>
          <span className="indicador-carga__barra" aria-hidden="true" />
          <span className="solo-lectores">Cargando…</span>
        </>
      )}
    </div>
  );
}
