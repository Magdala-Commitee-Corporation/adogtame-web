import type { ReactNode } from "react";
import { ApiError } from "../api/errores.ts";
import { Huella } from "./Huella.tsx";
import type { EstadoCarga } from "../hooks/useCarga.ts";

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return (
    <div className="estado estado--cargando" role="status">
      <span className="spinner" aria-hidden="true" />
      <p>{texto}</p>
    </div>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="estado estado--vacio">
      <span className="estado__icono" aria-hidden="true"><Huella /></span>
      <h2>{titulo}</h2>
      {children && <div>{children}</div>}
    </div>
  );
}

export function ErrorCarga({ error, alReintentar }: { error: Error; alReintentar?: () => void }) {
  const mensaje = error instanceof ApiError ? error.mensaje : "No pudimos cargar la información. Inténtalo de nuevo.";
  return (
    <div className="estado estado--error" role="alert">
      <span className="estado__icono" aria-hidden="true">!</span>
      <h2>Algo salió mal</h2>
      <p>{mensaje}</p>
      {alReintentar && (
        <button type="button" className="boton boton--secundario" onClick={alReintentar}>
          Reintentar
        </button>
      )}
    </div>
  );
}

export function Alerta({ tipo = "error", children }: { tipo?: "error" | "exito" | "info"; children: ReactNode }) {
  return (
    <div className={`alerta alerta--${tipo}`} role={tipo === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

/** Pinta cargando, error, vacío o los datos de una consulta (estados exigidos en cada listado). */
export function Resultado<T>({
  carga,
  esVacio,
  vacio,
  children,
}: {
  carga: EstadoCarga<T>;
  esVacio?: (d: T) => boolean;
  vacio?: ReactNode;
  children: (d: T) => ReactNode;
}) {
  if (carga.error) return <ErrorCarga error={carga.error} alReintentar={carga.recargar} />;
  if (carga.datos === undefined) return carga.cargando ? <Cargando /> : null;
  const vacioFn = esVacio ?? ((d: T) => Array.isArray(d) && d.length === 0);
  if (vacioFn(carga.datos)) return <>{vacio}</>;
  return <>{children(carga.datos)}</>;
}
