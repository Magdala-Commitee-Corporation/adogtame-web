import { createContext, useContext, type ReactNode } from "react";

export interface Confirmacion {
  titulo: string;
  mensaje: ReactNode;
  textoConfirmar?: string;
  peligro?: boolean;
}

export interface ValorAvisos {
  /** Diálogo de confirmación para acciones irreversibles (RNF-14). Devuelve `true` si se confirma. */
  confirmar: (c: Confirmacion) => Promise<boolean>;
  /** Mensaje breve de éxito. */
  avisar: (texto: string) => void;
}

export const ContextoAvisos = createContext<ValorAvisos | null>(null);

export function useAvisos(): ValorAvisos {
  const v = useContext(ContextoAvisos);
  if (!v) throw new Error("useAvisos debe usarse dentro de AvisosProvider");
  return v;
}
