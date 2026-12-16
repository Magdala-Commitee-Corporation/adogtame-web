import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, esCancelacion } from "../api/errores.ts";

export interface EstadoCarga<T> {
  datos: T | undefined;
  cargando: boolean;
  error: ApiError | Error | undefined;
  recargar: () => void;
  setDatos: (f: (anterior: T | undefined) => T | undefined) => void;
}

/** Ejecuta una consulta al montar (y cuando cambian las dependencias), cancelándola al salir. */
export function useCarga<T>(consulta: (signal: AbortSignal) => Promise<T>, deps: unknown[]): EstadoCarga<T> {
  const [datos, setDatosEstado] = useState<T | undefined>(undefined);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<ApiError | Error | undefined>(undefined);
  const [version, setVersion] = useState(0);
  const consultaRef = useRef(consulta);
  consultaRef.current = consulta;

  useEffect(() => {
    const ctl = new AbortController();
    setCargando(true);
    setError(undefined);
    consultaRef
      .current(ctl.signal)
      .then((d) => {
        if (!ctl.signal.aborted) setDatosEstado(d);
      })
      .catch((e: unknown) => {
        if (esCancelacion(e) || ctl.signal.aborted) return;
        setError(e instanceof Error ? e : new Error(String(e)));
      })
      .finally(() => {
        if (!ctl.signal.aborted) setCargando(false);
      });
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  const setDatos = useCallback((f: (a: T | undefined) => T | undefined) => setDatosEstado((a) => f(a)), []);
  return { datos, cargando, error, recargar, setDatos };
}
