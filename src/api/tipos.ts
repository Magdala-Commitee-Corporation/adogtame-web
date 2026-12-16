/** Tipos de dominio del frontend. Los nombres siguen el modelo de datos (adog_MER.md) en camelCase. */

export type Rol = "MIEMBRO" | "RESCATISTA" | "REFUGIO" | "ADMINISTRADOR";

export type DetalleCampos = Record<string, string>;

export interface PerfilPersona {
  idPersona?: string;
  nombre: string;
  telefono: string;
  fechaNacimiento: string;
  descripcion?: string | null;
  fotoUrl?: string | null;
}

export interface PerfilRefugio {
  idRefugio?: string;
  nombreInstitucion: string;
  ubicacion: string;
  telefono: string;
  descripcion?: string | null;
  fechaCreacion?: string | null;
  paginaWeb?: string | null;
  fotoUrl?: string | null;
}

/** Respuesta de GET /auth/me. */
export interface Usuario {
  idUsuario: string;
  correo: string;
  rol: Rol;
  /** Persona (MIEMBRO, RESCATISTA, ADMINISTRADOR) o refugio (REFUGIO). */
  perfil: Partial<PerfilPersona> & Partial<PerfilRefugio>;
}

/** Fila de los listados de rescatistas y refugios. */
export interface PerfilResumen {
  idUsuario: string;
  rol: Rol;
  nombre: string;
  fotoUrl?: string | null;
  descripcion?: string | null;
  ubicacion?: string | null;
}

export interface PerfilPublico extends PerfilResumen {
  /** Solo con sesión (RN-15). */
  telefono?: string | null;
  correo?: string | null;
  paginaWeb?: string | null;
  perros: PerroResumen[];
}

/** Fila del listado de administración de usuarios. */
export interface UsuarioAdmin {
  idUsuario: string;
  correo: string;
  rol: Rol;
  nombre: string;
  telefono: string;
  eliminado: boolean;
  perfil: Partial<PerfilPersona> & Partial<PerfilRefugio>;
}

export type Tamano = "pequeno" | "mediano" | "grande";
export type Pelaje = "corto" | "mediano" | "largo";
export type Sexo = "macho" | "hembra";
export type EstadoPerro = "disponible" | "adoptado";

export interface FotoPerro {
  clave: string;
  orden: number;
}

export interface ValorCatalogo {
  id: number;
  nombre: string;
}

export interface PerroResumen {
  idPerro: string;
  nombre: string;
  fechaNacimiento: string;
  tamano: Tamano;
  sexo: Sexo;
  estado: EstadoPerro;
  fotoPrincipal?: string | null;
  raza?: ValorCatalogo;
  esFavorito?: boolean;
  eliminado?: boolean;
}

export interface PublicadorPerro {
  idUsuario: string;
  nombre: string;
  rol: Rol;
  fotoUrl?: string | null;
  telefono?: string | null;
  correo?: string | null;
}

export interface Perro extends PerroResumen {
  idPublicador: string;
  publicador?: PublicadorPerro;
  pesoKg: number;
  pelaje: Pelaje;
  ubicacion: string;
  vacunasAlDia: boolean;
  esterilizado: boolean;
  descripcion?: string | null;
  caracteristicas?: string | null;
  necesidadesEspeciales?: string | null;
  fechaPublicacion: string;
  raza: ValorCatalogo;
  color: ValorCatalogo;
  fotos: FotoPerro[];
}

export interface FormularioPerro {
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
  descripcion: string;
  caracteristicas: string;
  necesidadesEspeciales: string;
  /** Claves de las fotos ya subidas, en orden (la primera es la principal). */
  fotos: string[];
}

export interface FiltrosPerros {
  q?: string;
  raza?: string;
  color?: string;
  edad?: "" | "cachorro" | "joven" | "adulto" | "senior";
  tamano?: "" | Tamano;
  sexo?: "" | Sexo;
  pelaje?: "" | Pelaje;
  esterilizado?: "" | "true" | "false";
  publicadoDesde?: string;
}

export interface ItemCatalogo {
  id: number;
  nombre: string;
  activo: boolean;
  enUso?: boolean;
}

export type EstadoSolicitud = "pendiente" | "aceptada" | "rechazada" | "cancelada";

export interface SolicitudAdopcion {
  idSolicitud: string;
  estado: EstadoSolicitud;
  fechaSolicitud: string;
  mensaje?: string;
  perro: { idPerro: string; nombre: string; fotoPrincipal?: string | null; estado?: EstadoPerro };
}

export interface SolicitudRecibida extends SolicitudAdopcion {
  solicitante: {
    idUsuario: string;
    nombre: string;
    fotoUrl?: string | null;
    telefono?: string | null;
    correo?: string | null;
  };
}

export interface SolicitudVerificacion {
  idSolicitud: string;
  tipo: "rescatista" | "refugio";
  estado: "pendiente" | "aprobada" | "rechazada";
  fechaSolicitud: string;
  nombre: string;
  correo: string;
  telefono?: string;
  ubicacion?: string;
  descripcion?: string;
  paginaWeb?: string;
}

export interface RespuestasTest {
  ritmo: -1 | 0 | 1;
  dedicacion: -1 | 0 | 1;
  vivienda: "departamento" | "casa_sin_patio" | "casa_con_patio";
  horasSolo: "menos_4" | "entre_4_8" | "mas_8";
  aceptaNecesidades: boolean;
  experiencia: -1 | 0 | 1;
  comentario?: string;
}

export interface Recomendacion {
  perro: PerroResumen;
  porQueEncaja: string;
  loQueDebesSaber: string;
}

export interface RespuestaRecomendaciones {
  recomendaciones: Recomendacion[];
}
