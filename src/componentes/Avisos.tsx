import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ContextoAvisos, type Confirmacion } from "./useAvisos.ts";

export function AvisosProvider({ children }: { children: ReactNode }) {
  const [pendiente, setPendiente] = useState<(Confirmacion & { resolver: (v: boolean) => void }) | null>(null);
  const [aviso, setAviso] = useState("");
  const dialogo = useRef<HTMLDialogElement>(null);
  const temporizador = useRef<number | undefined>(undefined);

  const confirmar = useCallback(
    (c: Confirmacion) => new Promise<boolean>((resolver) => setPendiente({ ...c, resolver })),
    [],
  );

  const avisar = useCallback((texto: string) => {
    setAviso(texto);
    window.clearTimeout(temporizador.current);
    temporizador.current = window.setTimeout(() => setAviso(""), 6000);
  }, []);

  useEffect(() => {
    const d = dialogo.current;
    if (pendiente && d && !d.open) d.showModal();
  }, [pendiente]);

  const cerrar = (valor: boolean) => {
    pendiente?.resolver(valor);
    dialogo.current?.close();
    setPendiente(null);
  };

  return (
    <ContextoAvisos.Provider value={{ confirmar, avisar }}>
      {children}
      <dialog ref={dialogo} className="dialogo" aria-labelledby="dialogo-titulo" onCancel={(e) => { e.preventDefault(); cerrar(false); }}>
        {pendiente && (
          <div className="dialogo__cuerpo">
            <h2 id="dialogo-titulo">{pendiente.titulo}</h2>
            <div className="dialogo__mensaje">{pendiente.mensaje}</div>
            <div className="dialogo__acciones">
              <button type="button" className="boton boton--secundario" onClick={() => cerrar(false)} autoFocus>
                Cancelar
              </button>
              <button
                type="button"
                className={`boton ${pendiente.peligro ? "boton--peligro" : ""}`}
                onClick={() => cerrar(true)}
              >
                {pendiente.textoConfirmar ?? "Confirmar"}
              </button>
            </div>
          </div>
        )}
      </dialog>
      <div className="avisos" role="status" aria-live="polite">
        {aviso && (
          <p className="aviso-flotante">
            {aviso}
            <button type="button" className="boton-icono" aria-label="Cerrar aviso" onClick={() => setAviso("")}>
              ×
            </button>
          </p>
        )}
      </div>
    </ContextoAvisos.Provider>
  );
}
