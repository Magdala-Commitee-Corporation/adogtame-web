import { createContext, useContext } from "react";
import type { Rol, Usuario } from "../api/tipos.ts";
import type { puede } from "../util/roles.ts";

export interface ValorSesion {
  usuario: Usuario | null;
  rol: Rol | undefined;
  /** `true` mientras se consulta `GET /api/auth/me` por primera vez. */
  cargando: boolean;
  nombre: string;
  iniciar: (correo: string, contrasena: string) => Promise<Usuario>;
  cerrar: (todas: boolean) => Promise<void>;
  recargar: () => Promise<void>;
  /** Limpia el estado local sin llamar a la API (cuenta eliminada). */
  olvidar: () => void;
  puede: typeof puede;
}

export const Contexto = createContext<ValorSesion | null>(null);

export const nombreDe = (u: Usuario | null) => u?.perfil.nombre ?? u?.perfil.nombreInstitucion ?? "";

export function useSesion(): ValorSesion {
  const v = useContext(Contexto);
  if (!v) throw new Error("useSesion debe usarse dentro de SesionProvider");
  return v;
}
