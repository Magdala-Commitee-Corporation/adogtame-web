import type { Pelaje, RespuestasTest, Rol, Sexo, SolicitudVerificacion, Tamano } from "../tipos.ts";

/** Datos de ejemplo de la API simulada (VITE_API_MOCK=true). Viven en memoria y se reinician al recargar. */

export interface UsuarioMock {
  idUsuario: string;
  correo: string;
  contrasena: string;
  rol: Rol;
  eliminado: boolean;
  confirmado: boolean;
  perfil: Record<string, unknown>;
}

export interface PerroMock {
  idPerro: string;
  idPublicador: string;
  nombre: string;
  idRaza: number;
  idColor: number;
  fechaNacimiento: string;
  tamano: Tamano;
  pesoKg: number;
  pelaje: Pelaje;
  sexo: Sexo;
  ubicacion: string;
  vacunasAlDia: boolean;
  esterilizado: boolean;
  estado: "disponible" | "adoptado";
  descripcion: string;
  caracteristicas: string;
  necesidadesEspeciales: string;
  fechaPublicacion: string;
  eliminado: boolean;
  fotos: string[];
}

export interface SolicitudMock {
  idSolicitud: string;
  idPerro: string;
  idPublicador: string;
  idSolicitante: string;
  estado: "pendiente" | "aceptada" | "rechazada" | "cancelada";
  mensaje: string;
  fechaSolicitud: string;
}

export interface CatalogoMock { id: number; nombre: string; activo: boolean }

const hace = (anios: number, meses = 0) => {
  const d = new Date();
  d.setFullYear(d.getFullYear() - anios);
  d.setMonth(d.getMonth() - meses);
  return d.toISOString().slice(0, 10);
};
const haceDias = (dias: number) => new Date(Date.now() - dias * 86_400_000).toISOString();

/** Foto de ejemplo: ilustración SVG con el color del perro (sin archivos externos). */
export function fotoSvg(fondo: string, emoji = "🐶", rotulo = ""): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="${fondo}"/><circle cx="200" cy="140" r="90" fill="rgba(255,255,255,.45)"/><text x="200" y="175" font-size="110" text-anchor="middle">${emoji}</text><text x="200" y="278" font-size="22" font-family="sans-serif" text-anchor="middle" fill="rgba(0,0,0,.45)">${rotulo}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

let contador = 100;
export const nuevoId = (prefijo: string) => `${prefijo}-${(contador += 1)}`;

export const razas: CatalogoMock[] = [
  { id: 1, nombre: "Mestizo", activo: true },
  { id: 2, nombre: "Labrador", activo: true },
  { id: 3, nombre: "Pastor alemán", activo: true },
  { id: 4, nombre: "Pug", activo: true },
  { id: 5, nombre: "Criollo andino", activo: true },
  { id: 6, nombre: "Shih tzu", activo: false },
];
export const colores: CatalogoMock[] = [
  { id: 1, nombre: "Café", activo: true },
  { id: 2, nombre: "Negro", activo: true },
  { id: 3, nombre: "Blanco", activo: true },
  { id: 4, nombre: "Dorado", activo: true },
  { id: 5, nombre: "Manchado", activo: true },
];

export const usuarios: UsuarioMock[] = [
  { idUsuario: "u-persona", correo: "persona@demo.test", contrasena: "Demo1234", rol: "MIEMBRO", eliminado: false, confirmado: true,
    perfil: { nombre: "Camila Andrade", telefono: "0991234567", fechaNacimiento: "1994-05-12", descripcion: "Vivo en Quito con mi familia y quiero sumar un compañero." } },
  { idUsuario: "u-rescatista", correo: "rescatista@demo.test", contrasena: "Demo1234", rol: "RESCATISTA", eliminado: false, confirmado: true,
    perfil: { nombre: "Mateo Salazar", telefono: "0987654321", fechaNacimiento: "1990-02-03", descripcion: "Rescato perros de la calle desde hace 6 años en el norte de Quito." } },
  { idUsuario: "u-refugio", correo: "refugio@demo.test", contrasena: "Demo1234", rol: "REFUGIO", eliminado: false, confirmado: true,
    perfil: { nombreInstitucion: "Huellitas del Valle", ubicacion: "Cumbayá, Quito", telefono: "0981112233", descripcion: "Refugio sin fines de lucro con más de 40 perros en busca de hogar.", fechaCreacion: "2016-08-20", paginaWeb: "https://huellitas.example.org" } },
  { idUsuario: "u-admin", correo: "admin@demo.test", contrasena: "Demo1234", rol: "ADMINISTRADOR", eliminado: false, confirmado: true,
    perfil: { nombre: "Admin Adogtame", telefono: "0970001122", fechaNacimiento: "1988-11-30" } },
  { idUsuario: "u-lucia", correo: "lucia@demo.test", contrasena: "Demo1234", rol: "MIEMBRO", eliminado: false, confirmado: true,
    perfil: { nombre: "Lucía Paredes", telefono: "0995556677", fechaNacimiento: "1999-09-09" } },
  { idUsuario: "u-baja", correo: "baja@demo.test", contrasena: "Demo1234", rol: "MIEMBRO", eliminado: true, confirmado: true,
    perfil: { nombre: "Diego Ortiz", telefono: "0993334455", fechaNacimiento: "1985-01-15" } },
];

const F = {
  cafe: "#e9c9a6", negro: "#b9b3ad", blanco: "#f3ece4", dorado: "#f2d49b", manchado: "#d9c2b0",
};

export const perros: PerroMock[] = [
  { idPerro: "p-luna", idPublicador: "u-refugio", nombre: "Luna", idRaza: 2, idColor: 4, fechaNacimiento: hace(2, 3), tamano: "grande", pesoKg: 27, pelaje: "corto", sexo: "hembra", ubicacion: "Cumbayá, Quito", vacunasAlDia: true, esterilizado: true, estado: "disponible", descripcion: "Luna es cariñosa y llena de energía. Le encanta correr y jugar a buscar la pelota.", caracteristicas: "Juguetona, sociable, convive con otros perros.", necesidadesEspeciales: "", fechaPublicacion: haceDias(3), eliminado: false, fotos: [fotoSvg(F.dorado, "🐕", "Luna"), fotoSvg("#f6dfb4", "🦴", "Luna jugando")] },
  { idPerro: "p-rocco", idPublicador: "u-rescatista", nombre: "Rocco", idRaza: 1, idColor: 1, fechaNacimiento: hace(4), tamano: "mediano", pesoKg: 14, pelaje: "mediano", sexo: "macho", ubicacion: "La Carolina, Quito", vacunasAlDia: true, esterilizado: false, estado: "disponible", descripcion: "Rocco fue rescatado de la calle. Es tranquilo y muy agradecido.", caracteristicas: "Tranquilo, bueno con niños, camina bien con correa.", necesidadesEspeciales: "", fechaPublicacion: haceDias(8), eliminado: false, fotos: [fotoSvg(F.cafe, "🐶", "Rocco")] },
  { idPerro: "p-nube", idPublicador: "u-refugio", nombre: "Nube", idRaza: 4, idColor: 3, fechaNacimiento: hace(0, 5), tamano: "pequeno", pesoKg: 4.5, pelaje: "corto", sexo: "hembra", ubicacion: "Cumbayá, Quito", vacunasAlDia: false, esterilizado: false, estado: "disponible", descripcion: "Una cachorra curiosa que está aprendiendo a socializar.", caracteristicas: "Curiosa, pequeña, ideal para departamento.", necesidadesEspeciales: "", fechaPublicacion: haceDias(1), eliminado: false, fotos: [fotoSvg(F.blanco, "🐩", "Nube")] },
  { idPerro: "p-thor", idPublicador: "u-rescatista", nombre: "Thor", idRaza: 3, idColor: 2, fechaNacimiento: hace(6), tamano: "grande", pesoKg: 34, pelaje: "largo", sexo: "macho", ubicacion: "Cotocollao, Quito", vacunasAlDia: true, esterilizado: true, estado: "disponible", descripcion: "Leal y protector. Necesita un hogar con espacio y paseos largos.", caracteristicas: "Protector, obediente, necesita ejercicio diario.", necesidadesEspeciales: "", fechaPublicacion: haceDias(15), eliminado: false, fotos: [fotoSvg(F.negro, "🐕‍🦺", "Thor")] },
  { idPerro: "p-canela", idPublicador: "u-persona", nombre: "Canela", idRaza: 5, idColor: 1, fechaNacimiento: hace(1, 6), tamano: "mediano", pesoKg: 12, pelaje: "corto", sexo: "hembra", ubicacion: "Valle de los Chillos", vacunasAlDia: true, esterilizado: true, estado: "disponible", descripcion: "Apareció en mi barrio y la cuidé durante un mes. Busca familia definitiva.", caracteristicas: "Dulce, tímida al inicio, muy apegada.", necesidadesEspeciales: "", fechaPublicacion: haceDias(20), eliminado: false, fotos: [fotoSvg(F.cafe, "🐕", "Canela")] },
  { idPerro: "p-bruno", idPublicador: "u-refugio", nombre: "Bruno", idRaza: 1, idColor: 5, fechaNacimiento: hace(9), tamano: "mediano", pesoKg: 16, pelaje: "corto", sexo: "macho", ubicacion: "Cumbayá, Quito", vacunasAlDia: true, esterilizado: true, estado: "disponible", descripcion: "Un abuelito adorable que solo quiere compañía y siestas al sol.", caracteristicas: "Tranquilo, sereno, ideal para personas mayores.", necesidadesEspeciales: "Toma medicación diaria para las articulaciones.", fechaPublicacion: haceDias(30), eliminado: false, fotos: [fotoSvg(F.manchado, "🐕", "Bruno")] },
  { idPerro: "p-mora", idPublicador: "u-rescatista", nombre: "Mora", idRaza: 1, idColor: 2, fechaNacimiento: hace(0, 8), tamano: "mediano", pesoKg: 9, pelaje: "mediano", sexo: "hembra", ubicacion: "La Carolina, Quito", vacunasAlDia: true, esterilizado: false, estado: "disponible", descripcion: "Cachorra juguetona, aprende muy rápido.", caracteristicas: "Activa, inteligente, le gusta jugar.", necesidadesEspeciales: "", fechaPublicacion: haceDias(5), eliminado: false, fotos: [fotoSvg("#c9c3bd", "🐶", "Mora")] },
  { idPerro: "p-simba", idPublicador: "u-refugio", nombre: "Simba", idRaza: 2, idColor: 4, fechaNacimiento: hace(3), tamano: "grande", pesoKg: 30, pelaje: "corto", sexo: "macho", ubicacion: "Cumbayá, Quito", vacunasAlDia: true, esterilizado: true, estado: "adoptado", descripcion: "Encontró su hogar el mes pasado.", caracteristicas: "Amigable y sociable.", necesidadesEspeciales: "", fechaPublicacion: haceDias(60), eliminado: false, fotos: [fotoSvg(F.dorado, "🐕", "Simba")] },
  { idPerro: "p-fuera", idPublicador: "u-baja", nombre: "Chispa", idRaza: 1, idColor: 1, fechaNacimiento: hace(2), tamano: "pequeno", pesoKg: 6, pelaje: "corto", sexo: "hembra", ubicacion: "Quito", vacunasAlDia: true, esterilizado: false, estado: "disponible", descripcion: "Publicada por una cuenta eliminada.", caracteristicas: "", necesidadesEspeciales: "", fechaPublicacion: haceDias(40), eliminado: true, fotos: [fotoSvg(F.cafe, "🐶", "Chispa")] },
  { idPerro: "p-kira", idPublicador: "u-rescatista", nombre: "Kira", idRaza: 3, idColor: 1, fechaNacimiento: hace(1, 2), tamano: "grande", pesoKg: 25, pelaje: "mediano", sexo: "hembra", ubicacion: "Cotocollao, Quito", vacunasAlDia: false, esterilizado: false, estado: "disponible", descripcion: "Joven y atlética, necesita dueños activos.", caracteristicas: "Muy activa, ideal para correr y hacer senderismo.", necesidadesEspeciales: "", fechaPublicacion: haceDias(11), eliminado: false, fotos: [fotoSvg(F.cafe, "🐕‍🦺", "Kira")] },
];

export const solicitudes: SolicitudMock[] = [
  { idSolicitud: "s-1", idPerro: "p-rocco", idPublicador: "u-rescatista", idSolicitante: "u-persona", estado: "pendiente",
    mensaje: "Hola, soy Camila Andrade (0991234567) y quiero adoptar a Rocco. Mi perfil: /usuarios/u-persona", fechaSolicitud: haceDias(2) },
  { idSolicitud: "s-2", idPerro: "p-simba", idPublicador: "u-refugio", idSolicitante: "u-persona", estado: "aceptada",
    mensaje: "Hola, soy Camila Andrade (0991234567) y quiero adoptar a Simba. Mi perfil: /usuarios/u-persona", fechaSolicitud: haceDias(45) },
  { idSolicitud: "s-3", idPerro: "p-luna", idPublicador: "u-refugio", idSolicitante: "u-lucia", estado: "pendiente",
    mensaje: "Hola, soy Lucía Paredes (0995556677) y quiero adoptar a Luna. Mi perfil: /usuarios/u-lucia", fechaSolicitud: haceDias(1) },
  { idSolicitud: "s-4", idPerro: "p-canela", idPublicador: "u-persona", idSolicitante: "u-lucia", estado: "pendiente",
    mensaje: "Hola, soy Lucía Paredes (0995556677) y quiero adoptar a Canela. Mi perfil: /usuarios/u-lucia", fechaSolicitud: haceDias(1) },
];

export const verificaciones: (SolicitudVerificacion & { idUsuario?: string; estado: "pendiente" | "aprobada" | "rechazada" })[] = [
  { idSolicitud: "v-1", tipo: "rescatista", estado: "pendiente", fechaSolicitud: haceDias(2), nombre: "Lucía Paredes", correo: "lucia@demo.test", telefono: "0995556677", idUsuario: "u-lucia" },
  { idSolicitud: "v-2", tipo: "refugio", estado: "pendiente", fechaSolicitud: haceDias(1), nombre: "Patitas Felices", correo: "contacto@patitas.example.org", telefono: "0984445566", ubicacion: "Sangolquí", descripcion: "Fundación que cuida perros rescatados de maltrato.", paginaWeb: "https://patitas.example.org" },
];

export const favoritos = new Map<string, string[]>([["u-persona", ["p-luna", "p-simba"]]]);
export const tests = new Map<string, RespuestasTest>();
