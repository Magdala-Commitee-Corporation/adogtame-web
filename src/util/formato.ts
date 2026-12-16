import type { EstadoSolicitud, Pelaje, Rol, Sexo, Tamano } from "../api/tipos.ts";

export const ETIQUETA_TAMANO: Record<Tamano, string> = { pequeno: "Pequeño", mediano: "Mediano", grande: "Grande" };
export const ETIQUETA_PELAJE: Record<Pelaje, string> = { corto: "Corto", mediano: "Mediano", largo: "Largo" };
export const ETIQUETA_SEXO: Record<Sexo, string> = { macho: "Macho", hembra: "Hembra" };
export const ETIQUETA_ROL: Record<Rol, string> = {
  MIEMBRO: "Persona",
  RESCATISTA: "Rescatista",
  REFUGIO: "Refugio",
  ADMINISTRADOR: "Administrador",
};
export const ETIQUETA_ROL_LARGA: Record<Rol, string> = {
  MIEMBRO: "Persona (miembro)",
  RESCATISTA: "Rescatista verificado",
  REFUGIO: "Refugio verificado",
  ADMINISTRADOR: "Administrador",
};
export const ETIQUETA_ESTADO_SOLICITUD: Record<EstadoSolicitud, string> = {
  pendiente: "Pendiente",
  aceptada: "Aceptada",
  rechazada: "Rechazada",
  cancelada: "Cancelada",
};

export function edadTexto(fechaNacimiento: string, hoy = new Date()): string {
  const n = new Date(fechaNacimiento);
  if (Number.isNaN(n.getTime())) return "";
  let meses = (hoy.getFullYear() - n.getFullYear()) * 12 + (hoy.getMonth() - n.getMonth());
  if (hoy.getDate() < n.getDate()) meses -= 1;
  meses = Math.max(0, meses);
  if (meses < 1) return "Recién nacido";
  if (meses < 12) return meses === 1 ? "1 mes" : `${meses} meses`;
  const a = Math.floor(meses / 12);
  return a === 1 ? "1 año" : `${a} años`;
}

export function fechaLarga(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("es-EC", { day: "numeric", month: "long", year: "numeric" });
}

export const hoyISO = () => new Date().toISOString().slice(0, 10);

/** Fecha ISO de hace `anios` años, para los límites de los campos de fecha. */
export function haceAnios(anios: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - anios);
  return d.toISOString().slice(0, 10);
}

export const TELEFONO_VALIDO = /^09\d{8}$/;
export const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Reglas mínimas de contraseña del cliente (la validación definitiva es del servidor). */
export function errorContrasena(c: string): string | undefined {
  if (c.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (!/[A-Za-z]/.test(c) || !/\d/.test(c)) return "La contraseña debe incluir letras y números.";
  return undefined;
}
