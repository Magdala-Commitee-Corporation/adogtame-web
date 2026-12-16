import { http, type OpcionesPeticion } from "./cliente.ts";
import { PREFIJO_FOTOS, rutas } from "./rutas.ts";
import type {
  EstadoPerro,
  FiltrosPerros,
  FormularioPerro,
  ItemCatalogo,
  Perro,
  PerfilPublico,
  PerfilResumen,
  PaginaPerros,
  PerroResumen,
  MiVerificacion,
  RespuestaLogin,
  RespuestaRecomendaciones,
  RespuestasTest,
  Rol,
  SolicitudAdopcion,
  SolicitudRecibida,
  SolicitudVerificacion,
  Usuario,
  UsuarioAdmin,
} from "./tipos.ts";

type Op = Pick<OpcionesPeticion, "signal">;

/** Las listas llegan como arreglo o, las de perros, como `{ items, total, pagina, limite }`. */
export function lista<T>(x: unknown): T[] {
  if (Array.isArray(x)) return x as T[];
  if (x && typeof x === "object") {
    const o = x as Record<string, unknown>;
    for (const k of ["items", "datos", "perros", "usuarios", "solicitudes"]) if (Array.isArray(o[k])) return o[k] as T[];
  }
  return [];
}

export function urlFoto(clave?: string | null): string | null {
  if (!clave) return null;
  if (/^(data:|https?:|\/)/.test(clave)) return clave;
  return `${PREFIJO_FOTOS}${clave}`;
}

export const authApi = {
  registrar: (d: { nombre: string; correo: string; contrasena: string; telefono: string; fechaNacimiento: string }) =>
    http.post(rutas.auth.registro, d, { sin401: true }),
  confirmarCorreo: (token: string) => http.post(rutas.auth.confirmarCorreo, { token }, { sin401: true }),
  /** Responde 204 exista o no la cuenta (no revela si el correo está registrado). */
  reenviarConfirmacion: (correo: string) => http.post(rutas.auth.reenviarConfirmacion, { correo }, { sin401: true }),
  login: (correo: string, contrasena: string) => http.post<RespuestaLogin>(rutas.auth.login, { correo, contrasena }, { sin401: true }),
  logout: (todas: boolean) => http.post(rutas.auth.logout, { todas }, { sin401: true }),
  olvidoContrasena: (correo: string) => http.post(rutas.auth.olvidoContrasena, { correo }, { sin401: true }),
  restablecerContrasena: (token: string, contrasena: string) =>
    http.post(rutas.auth.restablecerContrasena, { token, contrasena }, { sin401: true }),
  definirContrasena: (token: string, contrasena: string) =>
    http.post(rutas.auth.definirContrasena, { token, contrasena }, { sin401: true }),
  cambiarContrasena: (contrasenaActual: string, contrasenaNueva: string) =>
    http.put(rutas.auth.cambiarContrasena, { contrasenaActual, contrasenaNueva }),
  yo: (op?: Op) => http.get<Usuario>(rutas.auth.yo, { ...op, sin401: true, silenciosa: true }),
  actualizarPerfil: (d: Record<string, unknown>) => http.put<Usuario>(rutas.auth.yo, d),
  /** Foto de perfil (multipart `file`): devuelve la cuenta con `perfil.fotoUrl`. */
  subirFotoPerfil: (archivo: File) => http.post<Usuario>(rutas.auth.fotoPerfil, undefined, { archivo }),
  cambiarCorreo: (contrasenaActual: string, correoNuevo: string) =>
    http.post(rutas.auth.cambiarCorreo, { contrasenaActual, correoNuevo }),
  confirmarCambioCorreo: (token: string) => http.post(rutas.auth.confirmarCambioCorreo, { token }, { sin401: true }),
  eliminarCuenta: () => http.delete(rutas.auth.yo),
  rescatistas: async (op?: Op) => lista<PerfilResumen>(await http.get(rutas.auth.rescatistas, op)),
  refugios: async (op?: Op) => lista<PerfilResumen>(await http.get(rutas.auth.refugios, op)),
  perfilPublico: (id: string, op?: Op) => http.get<PerfilPublico>(rutas.auth.usuarioPublico(id), op),
  usuarios: async (consulta: { q?: string; incluirEliminados?: boolean }, op?: Op) =>
    lista<UsuarioAdmin>(await http.get(rutas.auth.usuarios, { ...op, consulta })),
  crearUsuario: (d: Record<string, unknown> & { rol: Rol }) => http.post<UsuarioAdmin>(rutas.auth.usuarios, d),
  editarUsuario: (id: string, d: Record<string, unknown>) => http.put<UsuarioAdmin>(rutas.auth.usuario(id), d),
  eliminarUsuario: (id: string) => http.delete(rutas.auth.usuario(id)),
  restaurarUsuario: (id: string) => http.post(rutas.auth.restaurarUsuario(id)),
};

export const dogsApi = {
  listar: async (f: FiltrosPerros & { incluirEliminados?: boolean; pagina?: number; limite?: number }, op?: Op): Promise<PaginaPerros> => {
    const r = await http.get<PaginaPerros | PerroResumen[]>(rutas.dogs.listado, { ...op, consulta: { ...f } });
    if (Array.isArray(r)) return { items: r, total: r.length, pagina: 1, limite: r.length };
    return { items: lista<PerroResumen>(r), total: r.total ?? 0, pagina: r.pagina ?? 1, limite: r.limite ?? 100 };
  },
  obtener: (id: string, op?: Op) => http.get<Perro>(rutas.dogs.perro(id), op),
  crear: (d: FormularioPerro) => http.post<Perro>(rutas.dogs.listado, d),
  editar: (id: string, d: FormularioPerro) => http.put<Perro>(rutas.dogs.perro(id), d),
  eliminar: (id: string) => http.delete(rutas.dogs.perro(id)),
  subirFoto: (archivo: File, idPerro?: string) =>
    http.post<{ clave: string }>(idPerro ? rutas.dogs.fotosDePerro(idPerro) : rutas.dogs.fotosTemporales, undefined, { archivo }),
  cambiarEstado: (id: string, estado: "disponible" | "adoptado") => http.put<{ idPerro: string; estado: EstadoPerro }>(rutas.dogs.estado(id), { estado }),
  marcarFavorito: (id: string) => http.put(rutas.dogs.favorito(id)),
  quitarFavorito: (id: string) => http.delete(rutas.dogs.favorito(id)),
  favoritos: async (op?: Op) => lista<PerroResumen>(await http.get(rutas.dogs.favoritos, op)),
  mios: async (op?: Op) => lista<PerroResumen>(await http.get(rutas.dogs.mios, op)),
  razas: async (op?: Op) => lista<ItemCatalogo>(await http.get(rutas.dogs.razas, op)),
  colores: async (op?: Op) => lista<ItemCatalogo>(await http.get(rutas.dogs.colores, op)),
  crearCatalogo: (tipo: "raza" | "color", nombre: string) =>
    http.post<ItemCatalogo>(tipo === "raza" ? rutas.dogs.razas : rutas.dogs.colores, { nombre }),
  editarCatalogo: (tipo: "raza" | "color", id: number, d: { nombre: string; activo: boolean }) =>
    http.put<ItemCatalogo>(tipo === "raza" ? rutas.dogs.raza(id) : rutas.dogs.color(id), d),
  eliminarCatalogo: (tipo: "raza" | "color", id: number) =>
    http.delete(tipo === "raza" ? rutas.dogs.raza(id) : rutas.dogs.color(id)),
};

export const requestsApi = {
  solicitarAdopcion: (idPerro: string) => http.post<SolicitudAdopcion>(rutas.requests.adopciones, { idPerro, confirmacion: true }),
  misSolicitudes: async (op?: Op) => lista<SolicitudAdopcion>(await http.get(rutas.requests.misAdopciones, op)),
  cancelar: (id: string) => http.post(rutas.requests.cancelarAdopcion(id)),
  recibidas: async (op?: Op) => lista<SolicitudRecibida>(await http.get(rutas.requests.adopcionesRecibidas, op)),
  aceptar: (id: string) => http.post(rutas.requests.aceptarAdopcion(id)),
  rechazar: (id: string) => http.post(rutas.requests.rechazarAdopcion(id)),
  solicitarRefugio: (d: Record<string, unknown>) => http.post(rutas.requests.verificacionRefugio, d, { sin401: true }),
  /** Foto opcional del refugio (multipart `foto`): devuelve la clave para `fotoClave`. */
  subirFotoRefugio: (archivo: File) =>
    http.post<{ clave: string }>(rutas.requests.fotoRefugio, undefined, { archivo, campoArchivo: "foto", sin401: true }),
  miVerificacion: async (op?: Op) => (await http.get<{ solicitud: MiVerificacion | null }>(rutas.requests.miVerificacion, op)).solicitud,
  solicitarRescatista: () => http.post(rutas.requests.verificacionRescatista),
  verificaciones: async (op?: Op) => lista<SolicitudVerificacion>(await http.get(rutas.requests.verificaciones, op)),
  aprobarVerificacion: (id: string) => http.post(rutas.requests.aprobarVerificacion(id)),
  rechazarVerificacion: (id: string) => http.post(rutas.requests.rechazarVerificacion(id)),
};

export const recApi = {
  obtenerTest: (op?: Op) => http.get<RespuestasTest>(rutas.recommendation.test, op),
  guardarTest: (d: RespuestasTest) => http.put(rutas.recommendation.test, d),
  eliminarTest: () => http.delete(rutas.recommendation.test),
  recomendaciones: (op?: Op) => http.get<RespuestaRecomendaciones>(rutas.recommendation.recomendaciones, op),
};
