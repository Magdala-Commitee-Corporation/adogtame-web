import type { Rol } from "../api/tipos.ts";

/** Capacidades por rol (manejo_roles.md §3 y §4). El servidor es quien autoriza de verdad. */
export const puede = {
  /** Test, recomendaciones y solicitar adopción: todos menos REFUGIO. */
  adoptar: (rol?: Rol) => !!rol && rol !== "REFUGIO",
  /** Publicar y gestionar perros: cualquier usuario registrado. */
  publicar: (rol?: Rol) => !!rol,
  administrar: (rol?: Rol) => rol === "ADMINISTRADOR",
  /** Solicitar verificación como rescatista: solo MIEMBRO. */
  solicitarVerificacion: (rol?: Rol) => rol === "MIEMBRO",
  /** El administrador no puede eliminar su cuenta (RN-11). */
  eliminarCuenta: (rol?: Rol) => !!rol && rol !== "ADMINISTRADOR",
};

export const TODOS_LOS_ROLES: Rol[] = ["MIEMBRO", "RESCATISTA", "REFUGIO", "ADMINISTRADOR"];
