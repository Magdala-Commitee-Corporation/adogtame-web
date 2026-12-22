import { useCallback, useState } from "react";
import { esApiError, esCancelacion } from "../api/errores.ts";
import type { DetalleCampos } from "../api/tipos.ts";

/** Estado de un envío de formulario: error general y errores por campo (junto a cada entrada). */
export function useEnvio() {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [campos, setCampos] = useState<DetalleCampos>({});

  const limpiar = useCallback(() => {
    setError(undefined);
    setCampos({});
  }, []);

  const ejecutar = useCallback(async <T,>(accion: () => Promise<T>): Promise<{ ok: true; valor: T } | { ok: false }> => {
    setEnviando(true);
    setError(undefined);
    setCampos({});
    try {
      return { ok: true, valor: await accion() };
    } catch (e) {
      if (!esCancelacion(e)) {
        if (esApiError(e)) {
          setCampos(e.campos);
          setError(e.mensaje);
        } else setError("Ocurrió un error inesperado. Inténtalo de nuevo.");
      }
      return { ok: false };
    } finally {
      setEnviando(false);
    }
  }, []);

  return { enviando, error, campos, ejecutar, limpiar, setCampos, setError };
}

export function mensajeDe(e: unknown): string {
  return esApiError(e) ? e.mensaje : "Ocurrió un error inesperado. Inténtalo de nuevo.";
}
