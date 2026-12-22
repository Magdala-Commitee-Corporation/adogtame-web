import type { RespuestasTest, Rol } from "../tipos.ts";
import {
  colores, favoritos, nuevoId, perros, razas, solicitudes, tests, usuarios, verificaciones,
  type CatalogoMock, type PerroMock, type UsuarioMock,
} from "./datos.ts";

/**
 * Servidor simulado: responde a las mismas rutas y con el mismo contrato de errores que la API real
 * (adog_MS.md). Solo para demostración y desarrollo sin backend.
 */

class ErrorMock extends Error {
  estado: number;
  codigo: string;
  mensaje: string;
  detalles?: Record<string, string>;
  constructor(estado: number, codigo: string, mensaje: string, detalles?: Record<string, string>) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
    this.mensaje = mensaje;
    this.detalles = detalles;
  }
}
const fallo = (estado: number, codigo: string, mensaje: string, detalles?: Record<string, string>) => new ErrorMock(estado, codigo, mensaje, detalles);
const noEncontrado = (m: string) => fallo(404, "NO_ENCONTRADO", m);
const validacion = (detalles: Record<string, string>) => fallo(400, "VALIDACION", "Revisa los datos ingresados.", detalles);

interface Ctx {
  params: Record<string, string>;
  consulta: URLSearchParams;
  cuerpo: Record<string, unknown>;
  archivo?: string;
  usuario?: UsuarioMock;
}
type Manejador = (c: Ctx) => unknown;
type Respuesta = { estado: number; cuerpo?: unknown };

const CLAVE_SESION = "adog_mock_sesion";
const sesionActual = () => sessionStorage.getItem(CLAVE_SESION);

const requiere = (c: Ctx): UsuarioMock => {
  if (!c.usuario) throw fallo(401, "NO_AUTENTICADO", "Tu sesión expiró. Inicia sesión nuevamente.");
  return c.usuario;
};
const requiereRol = (c: Ctx, ...roles: Rol[]): UsuarioMock => {
  const u = requiere(c);
  if (!roles.includes(u.rol)) throw fallo(403, "SIN_PERMISO", "No tienes permiso para realizar esta acción.");
  return u;
};
const str = (v: unknown) => (typeof v === "string" ? v : "");

const nombreDe = (u: UsuarioMock) => str(u.perfil.nombre) || str(u.perfil.nombreInstitucion);
const usuarioPorId = (id: string) => usuarios.find((u) => u.idUsuario === id);
const activo = (id: string) => {
  const u = usuarioPorId(id);
  return !!u && !u.eliminado;
};
const nombreCatalogo = (l: CatalogoMock[], id: number) => l.find((x) => x.id === id)?.nombre ?? "—";
const visible = (p: PerroMock, c: Ctx) => (!p.eliminado && activo(p.idPublicador)) || c.usuario?.rol === "ADMINISTRADOR";
const esFav = (c: Ctx, id: string) => !!c.usuario && (favoritos.get(c.usuario.idUsuario) ?? []).includes(id);

function resumenPerro(p: PerroMock, c: Ctx) {
  return {
    idPerro: p.idPerro, nombre: p.nombre, fechaNacimiento: p.fechaNacimiento, tamano: p.tamano, sexo: p.sexo, estado: p.estado,
    fotoPrincipal: p.fotos[0] ?? null, raza: { id: p.idRaza, nombre: nombreCatalogo(razas, p.idRaza) }, esFavorito: esFav(c, p.idPerro),
    eliminado: p.eliminado || !activo(p.idPublicador), idPublicador: p.idPublicador, fechaPublicacion: p.fechaPublicacion,
  };
}

/** Las listas de perros paginan como el servicio real: `{ items, total, pagina, limite }`. */
function paginar<T>(lista: T[], c: Ctx) {
  const limite = Math.min(100, Math.max(1, Number(c.consulta.get("limite")) || 100));
  const pagina = Math.max(1, Number(c.consulta.get("pagina")) || 1);
  return { items: lista.slice((pagina - 1) * limite, pagina * limite), total: lista.length, pagina, limite };
}

function detallePerro(p: PerroMock, c: Ctx) {
  const pub = usuarioPorId(p.idPublicador);
  return {
    ...resumenPerro(p, c),
    idPublicador: p.idPublicador, pesoKg: p.pesoKg, pelaje: p.pelaje, ubicacion: p.ubicacion, vacunasAlDia: p.vacunasAlDia,
    esterilizado: p.esterilizado, descripcion: p.descripcion, caracteristicas: p.caracteristicas, necesidadesEspeciales: p.necesidadesEspeciales,
    fechaPublicacion: p.fechaPublicacion, color: { id: p.idColor, nombre: nombreCatalogo(colores, p.idColor) },
    fotos: p.fotos.map((clave, i) => ({ clave, orden: i + 1 })),
    publicador: pub && {
      idUsuario: pub.idUsuario, nombre: nombreDe(pub), rol: pub.rol, verificado: pub.rol === "RESCATISTA" || pub.rol === "REFUGIO", fotoUrl: str(pub.perfil.fotoUrl) || null,
      // RN-15: teléfono y correo solo con sesión.
      ...(c.usuario ? { telefono: str(pub.perfil.telefono), correo: pub.correo } : {}),
    },
  };
}

const edadMeses = (iso: string) => (Date.now() - new Date(iso).getTime()) / (30.44 * 86_400_000);
function categoriaEdad(iso: string) {
  const m = edadMeses(iso);
  return m < 12 ? "cachorro" : m < 36 ? "joven" : m <= 96 ? "adulto" : "senior";
}

function validarPerro(b: Record<string, unknown>, conservar?: { idRaza: number; idColor: number }) {
  const d: Record<string, string> = {};
  if (!str(b.nombre).trim()) d.nombre = "El nombre es obligatorio.";
  if (!razas.find((r) => r.id === Number(b.idRaza) && (r.activo || r.id === conservar?.idRaza))) d.idRaza = "Selecciona una raza y un color válidos.";
  if (!colores.find((r) => r.id === Number(b.idColor) && (r.activo || r.id === conservar?.idColor))) d.idColor = "Selecciona una raza y un color válidos.";
  const peso = Number(b.pesoKg);
  if (!(peso >= 0.5 && peso <= 90)) d.pesoKg = "El peso debe estar entre 0,5 y 90 kg.";
  const n = str(b.fechaNacimiento);
  if (!n || n > new Date().toISOString().slice(0, 10)) d.fechaNacimiento = "La fecha de nacimiento no puede ser futura.";
  const fotos = Array.isArray(b.fotos) ? b.fotos : [];
  if (fotos.length < 1 || fotos.length > 5) d.fotos = "Sube de 1 a 5 fotos.";
  if (Object.keys(d).length) throw validacion(d);
}

function validarPersona(b: Record<string, unknown>, conTelefono = true) {
  const d: Record<string, string> = {};
  if (conTelefono && !/^09\d{8}$/.test(str(b.telefono))) d.telefono = "El teléfono debe tener 10 dígitos y empezar con 09.";
  if (Object.keys(d).length) throw validacion(d);
}

const correoEnUso = () => fallo(409, "CORREO_EN_USO", "El correo ya está registrado.", { correo: "El correo ya está registrado." });
const correoUsado = (correo: string) =>
  usuarios.some((u) => u.correo.toLowerCase() === correo.toLowerCase()) ||
  verificaciones.some((v) => v.estado === "pendiente" && v.tipo === "refugio" && v.correo.toLowerCase() === correo.toLowerCase());

/** Rechaza las solicitudes pendientes de un perro (flujo F4/F5). */
function rechazarPendientes(idPerro: string, salvo?: string) {
  for (const s of solicitudes) if (s.idPerro === idPerro && s.estado === "pendiente" && s.idSolicitud !== salvo) s.estado = "rechazada";
}

function recomendar(t: RespuestasTest, c: Ctx) {
  const u = requiere(c);
  const candidatos = perros.filter((p) => p.estado === "disponible" && !p.eliminado && activo(p.idPublicador) && p.idPublicador !== u.idUsuario);
  const puntuado = candidatos
    .map((p) => {
      const m = edadMeses(p.fechaNacimiento);
      const edadN = m < 12 ? 1 : m < 36 ? 0.5 : m <= 96 ? -0.5 : -1;
      const tam = p.tamano === "pequeno" ? -1 : p.tamano === "mediano" ? 0 : 1;
      let puntos = 10 - Math.abs(t.ritmo - edadN) * 2 - Math.abs(t.ritmo - tam) - (t.vivienda === "departamento" && tam > 0 ? 3 : 0);
      if (!t.aceptaNecesidades && p.necesidadesEspeciales) puntos -= 100;
      if (t.experiencia < 0 && (p.tamano === "grande" || m < 12)) puntos -= 2;
      return { p, puntos };
    })
    .filter((x) => x.puntos > -50)
    .sort((a, b) => b.puntos - a.puntos)
    .slice(0, 6);
  return {
    fuente: "respaldo" as const,
    ...(puntuado.length === 0 ? { mensaje: "Por ahora no hay perros que cumplan tus condiciones. Realiza el test nuevamente o explora el listado de perros." } : {}),
    recomendaciones: puntuado.map(({ p }) => {
      const m = edadMeses(p.fechaNacimiento);
      const porQue = `${p.nombre} es ${p.tamano === "grande" ? "grande y enérgico" : p.tamano === "mediano" ? "de tamaño mediano" : "pequeño"} y su ritmo va con ${
        t.ritmo > 0 ? "tu vida activa" : t.ritmo < 0 ? "tu estilo tranquilo" : "tu ritmo moderado"
      }${t.vivienda === "departamento" && p.tamano !== "grande" ? "; se adapta bien a un departamento" : ""}.`;
      const saber = m < 12 ? "Es cachorro: necesitará paciencia, paseos frecuentes y entrenamiento." : p.necesidadesEspeciales ? `Tiene necesidades especiales: ${p.necesidadesEspeciales}` : p.vacunasAlDia ? "Tiene las vacunas al día; consulta con su publicador los cuidados de rutina." : "Sus vacunas están pendientes: planea una visita al veterinario.";
      return { perro: resumenPerro(p, c), porQueEncaja: porQue, loQueDebesSaber: saber };
    }),
  };
}

// ---- Tabla de rutas ---------------------------------------------------------------------------

const rutas: { metodo: string; patron: RegExp; claves: string[]; fn: Manejador }[] = [];
function ruta(metodo: string, plantilla: string, fn: Manejador) {
  const claves: string[] = [];
  const patron = new RegExp("^" + plantilla.replace(/:([a-zA-Z]+)/g, (_, k: string) => (claves.push(k), "([^/]+)")) + "$");
  rutas.push({ metodo, patron, claves, fn });
}

// Auth ------------------------------------------------------------------------------------------
ruta("POST", "/api/auth/register", (c) => {
  const b = c.cuerpo;
  const d: Record<string, string> = {};
  if (!str(b.nombre).trim()) d.nombre = "El nombre es obligatorio.";
  if (!/^09\d{8}$/.test(str(b.telefono))) d.telefono = "El teléfono debe tener 10 dígitos y empezar con 09.";
  if (Object.keys(d).length) throw validacion(d);
  if (correoUsado(str(b.correo))) throw correoEnUso();
  usuarios.push({ idUsuario: nuevoId("u"), correo: str(b.correo), contrasena: str(b.contrasena), rol: "MIEMBRO", eliminado: false, confirmado: false,
    perfil: { nombre: str(b.nombre), telefono: str(b.telefono), fechaNacimiento: str(b.fechaNacimiento) } });
  return { estado: 201, cuerpo: { mensaje: "Cuenta creada. Revisa tu correo para confirmarla." } };
});
const ENLACE_INVALIDO = "El enlace no es válido o ha caducado.";
ruta("POST", "/api/auth/email/confirm", (c) => {
  if (["invalido", "expirado"].includes(str(c.cuerpo.token))) throw fallo(409, "CONFLICTO", ENLACE_INVALIDO);
  // Demostración: el enlace confirma la cuenta registrada más reciente que aún no se confirmó.
  const u = [...usuarios].reverse().find((x) => !x.confirmado && x.contrasena);
  if (u) u.confirmado = true;
  return { estado: 204 };
});
ruta("POST", "/api/auth/email/resend", () => ({ estado: 204 }));
ruta("POST", "/api/auth/login", (c) => {
  const u = usuarios.find((x) => x.correo.toLowerCase() === str(c.cuerpo.correo).toLowerCase());
  if (!u || u.eliminado || !u.contrasena || u.contrasena !== str(c.cuerpo.contrasena)) throw fallo(401, "NO_AUTENTICADO", "Usuario o contraseña incorrectos.");
  if (!u.confirmado) throw fallo(401, "NO_AUTENTICADO", "Debes confirmar tu correo antes de iniciar sesión.");
  sessionStorage.setItem(CLAVE_SESION, u.idUsuario);
  return { idUsuario: u.idUsuario, rol: u.rol };
});
ruta("POST", "/api/auth/logout", () => { sessionStorage.removeItem(CLAVE_SESION); return { estado: 204 }; });
ruta("POST", "/api/auth/password/forgot", () => ({ estado: 204 }));
const conToken = (c: Ctx) => {
  if (["invalido", "expirado"].includes(str(c.cuerpo.token))) throw fallo(409, "CONFLICTO", ENLACE_INVALIDO);
  return { estado: 204 };
};
ruta("POST", "/api/auth/password/reset", conToken);
ruta("POST", "/api/auth/password/define", (c) => {
  conToken(c);
  // Demostración: define la contraseña de la cuenta creada más reciente que aún no tiene una.
  const u = [...usuarios].reverse().find((x) => !x.contrasena);
  if (u) { u.contrasena = str(c.cuerpo.contrasena); u.confirmado = true; }
  return { estado: 204 };
});
ruta("PUT", "/api/auth/me/password", (c) => {
  const u = requiere(c);
  if (u.contrasena !== str(c.cuerpo.contrasenaActual)) throw validacion({ contrasenaActual: "La contraseña actual no es correcta." });
  u.contrasena = str(c.cuerpo.contrasenaNueva);
  return { estado: 204 };
});
const tipoPerfil = (u: UsuarioMock) => (u.rol === "REFUGIO" ? "refugio" : "persona");
const publicoDeUsuario = (u: UsuarioMock) => ({
  idUsuario: u.idUsuario, correo: u.correo, correoConfirmado: u.confirmado, rol: u.rol, nombre: nombreDe(u), telefono: str(u.perfil.telefono),
  perfil: { tipo: tipoPerfil(u), fotoUrl: null, descripcion: null, ...u.perfil }, eliminado: u.eliminado,
});
const cuentaAdmin = (u: UsuarioMock) => ({ ...publicoDeUsuario(u), perfil: { tipo: tipoPerfil(u), fotoUrl: null, ...u.perfil } });
ruta("POST", "/api/auth/me/photo", (c) => {
  const u = requiere(c);
  if (!c.archivo) throw validacion({ file: "Adjunta una imagen." });
  u.perfil = { ...u.perfil, fotoUrl: c.archivo };
  return publicoDeUsuario(u);
});
ruta("GET", "/api/auth/me", (c) => publicoDeUsuario(requiere(c)));
ruta("PUT", "/api/auth/me", (c) => {
  const u = requiere(c);
  validarPersona(c.cuerpo);
  u.perfil = { ...u.perfil, ...c.cuerpo };
  return publicoDeUsuario(u);
});
ruta("DELETE", "/api/auth/me", (c) => {
  const u = requiereRol(c, "MIEMBRO", "RESCATISTA", "REFUGIO");
  u.eliminado = true;
  for (const p of perros) if (p.idPublicador === u.idUsuario) rechazarPendientes(p.idPerro);
  solicitudes.filter((s) => s.idSolicitante === u.idUsuario && s.estado === "pendiente").forEach((s) => (s.estado = "rechazada"));
  tests.delete(u.idUsuario);
  sessionStorage.removeItem(CLAVE_SESION);
  return { estado: 204 };
});
ruta("POST", "/api/auth/me/email", (c) => {
  const u = requiere(c);
  if (u.contrasena !== str(c.cuerpo.contrasenaActual)) throw validacion({ contrasenaActual: "La contraseña actual no es correcta." });
  if (correoUsado(str(c.cuerpo.correoNuevo))) throw correoEnUso();
  return { estado: 204 };
});
ruta("POST", "/api/auth/me/email/confirm", conToken);

const resumenPerfil = (u: UsuarioMock) => ({
  idUsuario: u.idUsuario, rol: u.rol, nombre: nombreDe(u), fotoUrl: str(u.perfil.fotoUrl) || null,
  descripcion: str(u.perfil.descripcion) || null, ubicacion: str(u.perfil.ubicacion) || null,
});
const verificado = (rol: Rol) => (u: UsuarioMock) => u.rol === rol && !u.eliminado;
ruta("GET", "/api/auth/rescuers", () => usuarios.filter(verificado("RESCATISTA")).map(resumenPerfil));
ruta("GET", "/api/auth/shelters", () => usuarios.filter(verificado("REFUGIO")).map(resumenPerfil));
ruta("GET", "/api/auth/users/:id", (c) => {
  const u = usuarioPorId(c.params.id);
  if (!u || (u.eliminado && c.usuario?.rol !== "ADMINISTRADOR")) throw noEncontrado("Usuario no encontrado");
  return {
    ...resumenPerfil(u), verificado: u.rol === "RESCATISTA" || u.rol === "REFUGIO", paginaWeb: str(u.perfil.paginaWeb) || null,
    ...(c.usuario ? { telefono: str(u.perfil.telefono), correo: u.correo } : {}),
    perros: perros.filter((p) => p.idPublicador === u.idUsuario && !p.eliminado).map((p) => resumenPerro(p, c)),
  };
});
ruta("GET", "/api/auth/users", (c) => {
  requiereRol(c, "ADMINISTRADOR");
  const q = (c.consulta.get("q") ?? "").toLowerCase();
  const conEliminados = c.consulta.get("incluirEliminados") === "true";
  return usuarios
    .filter((u) => (conEliminados || !u.eliminado) && (!q || nombreDe(u).toLowerCase().includes(q) || u.correo.toLowerCase().includes(q)))
    .map(cuentaAdmin);
});
ruta("POST", "/api/auth/users", (c) => {
  requiereRol(c, "ADMINISTRADOR");
  validarPersona(c.cuerpo);
  const { rol, correo, ...perfil } = c.cuerpo;
  if (correoUsado(str(correo))) throw correoEnUso();
  const u: UsuarioMock = { idUsuario: nuevoId("u"), correo: str(correo), contrasena: "", rol: rol as Rol, eliminado: false, confirmado: false, perfil };
  usuarios.push(u);
  return { estado: 201, cuerpo: cuentaAdmin(u) };
});
ruta("PUT", "/api/auth/users/:id", (c) => {
  requiereRol(c, "ADMINISTRADOR");
  validarPersona(c.cuerpo);
  const u = usuarioPorId(c.params.id);
  if (!u) throw noEncontrado("Usuario no encontrado");
  u.perfil = { ...u.perfil, ...c.cuerpo };
  return cuentaAdmin(u);
});
ruta("DELETE", "/api/auth/users/:id", (c) => {
  const admin = requiereRol(c, "ADMINISTRADOR");
  const u = usuarioPorId(c.params.id);
  if (!u) throw noEncontrado("Usuario no encontrado");
  if (u.idUsuario === admin.idUsuario) throw fallo(409, "CONFLICTO", "No puedes eliminar tu propia cuenta.");
  u.eliminado = true;
  solicitudes.filter((s) => s.idSolicitante === u.idUsuario && s.estado === "pendiente").forEach((s) => (s.estado = "rechazada"));
  for (const p of perros) if (p.idPublicador === u.idUsuario) rechazarPendientes(p.idPerro);
  tests.delete(u.idUsuario);
  return cuentaAdmin(u);
});
ruta("POST", "/api/auth/users/:id/restore", (c) => {
  requiereRol(c, "ADMINISTRADOR");
  const u = usuarioPorId(c.params.id);
  if (!u) throw noEncontrado("Usuario no encontrado");
  u.eliminado = false;
  return cuentaAdmin(u);
});

// Dogs ------------------------------------------------------------------------------------------
ruta("GET", "/api/dogs/mine", (c) => {
  const u = requiere(c);
  return paginar(perros.filter((p) => p.idPublicador === u.idUsuario && !p.eliminado).sort((a, b) => b.fechaPublicacion.localeCompare(a.fechaPublicacion)).map((p) => resumenPerro(p, c)), c);
});
ruta("GET", "/api/dogs/favorites", (c) => {
  const u = requiere(c);
  const ids = [...(favoritos.get(u.idUsuario) ?? [])].reverse();
  return paginar(ids.map((id) => perros.find((p) => p.idPerro === id)).filter((p): p is PerroMock => !!p && !p.eliminado && activo(p.idPublicador)).map((p) => resumenPerro(p, c)), c);
});
ruta("POST", "/api/dogs/photos", (c) => {
  requiere(c);
  if (!c.archivo) throw validacion({ file: "Adjunta una imagen." });
  return { estado: 201, cuerpo: { clave: c.archivo } };
});
const catalogo = (lista: CatalogoMock[], base: string, etiqueta: string) => {
  ruta("GET", base, (c) => lista.filter((x) => x.activo || c.usuario?.rol === "ADMINISTRADOR").map((x) => ({ ...x, enUso: perros.some((p) => (lista === razas ? p.idRaza : p.idColor) === x.id) })));
  ruta("POST", base, (c) => {
    requiereRol(c, "ADMINISTRADOR");
    const nombre = str(c.cuerpo.nombre).trim();
    if (!nombre) throw validacion({ nombre: "Ingresa un nombre." });
    if (lista.some((x) => x.nombre.toLowerCase() === nombre.toLowerCase())) throw fallo(409, "CONFLICTO", "El valor ya existe.");
    const nuevo = { id: Math.max(0, ...lista.map((x) => x.id)) + 1, nombre, activo: true };
    lista.push(nuevo);
    return { estado: 201, cuerpo: nuevo };
  });
  ruta("PUT", `${base}/:id`, (c) => {
    requiereRol(c, "ADMINISTRADOR");
    const x = lista.find((i) => i.id === Number(c.params.id));
    if (!x) throw noEncontrado(`${etiqueta} no encontrado`);
    const nombre = str(c.cuerpo.nombre).trim();
    if (lista.some((i) => i.id !== x.id && i.nombre.toLowerCase() === nombre.toLowerCase())) throw fallo(409, "CONFLICTO", "El valor ya existe.");
    x.nombre = nombre || x.nombre;
    if (typeof c.cuerpo.activo === "boolean") x.activo = c.cuerpo.activo;
    return x;
  });
  ruta("DELETE", `${base}/:id`, (c) => {
    requiereRol(c, "ADMINISTRADOR");
    const i = lista.findIndex((x) => x.id === Number(c.params.id));
    if (i < 0) throw noEncontrado(`${etiqueta} no encontrado`);
    if (perros.some((p) => (lista === razas ? p.idRaza : p.idColor) === lista[i].id)) throw fallo(409, "CONFLICTO", "El valor está en uso; solo puede desactivarse.");
    lista.splice(i, 1);
    return { estado: 204 };
  });
};
catalogo(razas, "/api/dogs/catalogs/breeds", "Raza");
catalogo(colores, "/api/dogs/catalogs/colors", "Color");

ruta("GET", "/api/dogs", (c) => {
  const q = c.consulta;
  const admin = c.usuario?.rol === "ADMINISTRADOR" && q.get("incluirEliminados") === "true";
  const texto = (q.get("q") ?? "").toLowerCase();
  return paginar(perros
    .filter((p) => (admin ? true : p.estado === "disponible" && !p.eliminado && activo(p.idPublicador)))
    .filter((p) => !texto || p.nombre.toLowerCase().includes(texto))
    .filter((p) => !q.get("raza") || p.idRaza === Number(q.get("raza")))
    .filter((p) => !q.get("color") || p.idColor === Number(q.get("color")))
    .filter((p) => !q.get("tamano") || p.tamano === q.get("tamano"))
    .filter((p) => !q.get("sexo") || p.sexo === q.get("sexo"))
    .filter((p) => !q.get("pelaje") || p.pelaje === q.get("pelaje"))
    .filter((p) => !q.get("edad") || categoriaEdad(p.fechaNacimiento) === q.get("edad"))
    .filter((p) => !q.get("esterilizado") || String(p.esterilizado) === q.get("esterilizado"))
    .filter((p) => !q.get("publicadoDesde") || p.fechaPublicacion.slice(0, 10) >= (q.get("publicadoDesde") ?? ""))
 .sort((a, b) => b.fechaPublicacion.localeCompare(a.fechaPublicacion))
    .map((p) => resumenPerro(p, c)), c);
});
ruta("POST", "/api/dogs", (c) => {
  const u = requiere(c);
  validarPerro(c.cuerpo);
  const b = c.cuerpo;
  const p: PerroMock = {
    idPerro: nuevoId("p"), idPublicador: u.idUsuario, nombre: str(b.nombre), idRaza: Number(b.idRaza), idColor: Number(b.idColor),
    fechaNacimiento: str(b.fechaNacimiento), tamano: b.tamano as PerroMock["tamano"], pesoKg: Number(b.pesoKg), pelaje: b.pelaje as PerroMock["pelaje"],
    sexo: b.sexo as PerroMock["sexo"], ubicacion: str(b.ubicacion), vacunasAlDia: !!b.vacunasAlDia, esterilizado: !!b.esterilizado,
    estado: "disponible", descripcion: str(b.descripcion), caracteristicas: str(b.caracteristicas), necesidadesEspeciales: str(b.necesidadesEspeciales),
    fechaPublicacion: new Date().toISOString(), eliminado: false, fotos: (b.fotos as string[]).slice(),
  };
  perros.unshift(p);
  return { estado: 201, cuerpo: detallePerro(p, c) };
});
ruta("PUT", "/api/dogs/:id/favorite", (c) => {
  const u = requiere(c);
  const p = perros.find((x) => x.idPerro === c.params.id);
  if (!p || !visible(p, c)) throw noEncontrado("Perro no encontrado");
  const l = favoritos.get(u.idUsuario) ?? [];
  if (!l.includes(p.idPerro)) l.push(p.idPerro);
  favoritos.set(u.idUsuario, l);
  return { estado: 204 };
});
ruta("DELETE", "/api/dogs/:id/favorite", (c) => {
  const u = requiere(c);
  favoritos.set(u.idUsuario, (favoritos.get(u.idUsuario) ?? []).filter((i) => i !== c.params.id));
  return { estado: 204 };
});
ruta("POST", "/api/dogs/:id/photos", (c) => {
  requiere(c);
  if (!c.archivo) throw validacion({ file: "Adjunta una imagen." });
  return { estado: 201, cuerpo: { clave: c.archivo } };
});
ruta("PUT", "/api/dogs/:id/status", (c) => {
  const u = requiere(c);
  const p = perros.find((x) => x.idPerro === c.params.id);
  if (!p || p.eliminado) throw noEncontrado("Perro no encontrado");
  if (p.idPublicador !== u.idUsuario) throw fallo(403, "SIN_PERMISO", "No tienes permiso para modificar este perro.");
  p.estado = c.cuerpo.estado === "adoptado" ? "adoptado" : "disponible";
  if (p.estado === "adoptado") rechazarPendientes(p.idPerro);
  return { idPerro: p.idPerro, estado: p.estado };
});
ruta("GET", "/api/dogs/:id", (c) => {
  const p = perros.find((x) => x.idPerro === c.params.id);
  if (!p || !visible(p, c)) throw noEncontrado("Perro no encontrado");
  return detallePerro(p, c);
});
ruta("PUT", "/api/dogs/:id", (c) => {
  const u = requiere(c);
  const p = perros.find((x) => x.idPerro === c.params.id);
  if (!p || p.eliminado) throw noEncontrado("Perro no encontrado");
  if (p.idPublicador !== u.idUsuario) throw fallo(403, "SIN_PERMISO", "No tienes permiso para editar este perro");
  const b = c.cuerpo;
  // Un valor desactivado que el perro ya usa se conserva (RN-26).
  validarPerro(b, { idRaza: p.idRaza, idColor: p.idColor });
  Object.assign(p, {
    nombre: str(b.nombre), idRaza: Number(b.idRaza), idColor: Number(b.idColor), fechaNacimiento: str(b.fechaNacimiento), tamano: b.tamano, pesoKg: Number(b.pesoKg),
    pelaje: b.pelaje, sexo: b.sexo, ubicacion: str(b.ubicacion), vacunasAlDia: !!b.vacunasAlDia, esterilizado: !!b.esterilizado,
    descripcion: str(b.descripcion), caracteristicas: str(b.caracteristicas), necesidadesEspeciales: str(b.necesidadesEspeciales), fotos: (b.fotos as string[]).slice(),
  });
  return detallePerro(p, c);
});
ruta("DELETE", "/api/dogs/:id", (c) => {
  const u = requiere(c);
  const p = perros.find((x) => x.idPerro === c.params.id);
  if (!p || p.eliminado) throw noEncontrado("Perro no encontrado");
  if (p.idPublicador !== u.idUsuario && u.rol !== "ADMINISTRADOR") throw fallo(403, "SIN_PERMISO", "No tienes permiso para eliminar este perro");
  p.eliminado = true;
  rechazarPendientes(p.idPerro);
  return { estado: 204 };
});

// Requests --------------------------------------------------------------------------------------
const resumenSolicitud = (s: (typeof solicitudes)[number], c: Ctx) => {
  const p = perros.find((x) => x.idPerro === s.idPerro);
  return {
    idSolicitud: s.idSolicitud, estado: s.estado, fechaSolicitud: s.fechaSolicitud, mensaje: s.mensaje,
    perro: { idPerro: s.idPerro, nombre: p?.nombre ?? "Perro", fotoPrincipal: p?.fotos[0] ?? null, estado: p?.estado, eliminado: !p || p.eliminado || !activo(p.idPublicador) },
    ...(c.usuario?.idUsuario === s.idPublicador ? (() => {
      const sol = usuarioPorId(s.idSolicitante);
      return { solicitante: { idUsuario: s.idSolicitante, nombre: sol ? nombreDe(sol) : "Usuario", fotoUrl: str(sol?.perfil.fotoUrl) || null, telefono: sol ? str(sol.perfil.telefono) : "", correo: sol?.correo ?? "", eliminado: !sol || sol.eliminado } };
    })() : {}),
  };
};
ruta("POST", "/api/requests/adoptions", (c) => {
  const u = requiereRol(c, "MIEMBRO", "RESCATISTA", "ADMINISTRADOR");
  const p = perros.find((x) => x.idPerro === str(c.cuerpo.idPerro));
  if (!p || !visible(p, c)) throw noEncontrado("Perro no encontrado");
  if (p.estado === "adoptado") throw fallo(409, "CONFLICTO", "Este perro ya fue adoptado.");
  if (p.idPublicador === u.idUsuario) throw fallo(403, "SIN_PERMISO", "No puedes solicitar un perro propio");
  if (solicitudes.some((s) => s.idPerro === p.idPerro && s.idSolicitante === u.idUsuario && s.estado === "pendiente"))
    throw fallo(409, "CONFLICTO", "Ya tienes una solicitud pendiente para este perro");
  const s = { idSolicitud: nuevoId("s"), idPerro: p.idPerro, idPublicador: p.idPublicador, idSolicitante: u.idUsuario, estado: "pendiente" as const,
    mensaje: `Hola, soy ${nombreDe(u)} (${str(u.perfil.telefono)}) y quiero adoptar a ${p.nombre}. Mi perfil: /usuarios/${u.idUsuario}`, fechaSolicitud: new Date().toISOString() };
  solicitudes.unshift(s);
  return { estado: 201, cuerpo: resumenSolicitud(s, c) };
});
ruta("GET", "/api/requests/adoptions/mine", (c) => {
  const u = requiere(c);
  return solicitudes.filter((s) => s.idSolicitante === u.idUsuario).sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud)).map((s) => resumenSolicitud(s, c));
});
ruta("GET", "/api/requests/adoptions/received", (c) => {
  const u = requiere(c);
  return solicitudes.filter((s) => s.idPublicador === u.idUsuario).sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud)).map((s) => resumenSolicitud(s, c));
});
ruta("POST", "/api/requests/adoptions/:id/cancel", (c) => {
  const u = requiere(c);
  const s = solicitudes.find((x) => x.idSolicitud === c.params.id && x.idSolicitante === u.idUsuario);
  if (!s) throw noEncontrado("Solicitud no encontrada");
  if (s.estado !== "pendiente") throw fallo(409, "CONFLICTO", "La solicitud ya no está pendiente y no puede cancelarse.");
  s.estado = "cancelada";
  return { estado: 204 };
});
const resolverAdopcion = (aceptar: boolean): Manejador => (c) => {
  const u = requiere(c);
  const s = solicitudes.find((x) => x.idSolicitud === c.params.id && x.idPublicador === u.idUsuario);
  if (!s) throw noEncontrado("Solicitud no encontrada");
  if (s.estado !== "pendiente") throw fallo(409, "CONFLICTO", "La solicitud ya no está pendiente.");
  s.estado = aceptar ? "aceptada" : "rechazada";
  if (aceptar) {
    const p = perros.find((x) => x.idPerro === s.idPerro);
    if (p) p.estado = "adoptado";
    rechazarPendientes(s.idPerro, s.idSolicitud);
  }
  return { estado: 204 };
};
ruta("POST", "/api/requests/adoptions/:id/accept", resolverAdopcion(true));
ruta("POST", "/api/requests/adoptions/:id/reject", resolverAdopcion(false));

ruta("POST", "/api/requests/verifications/shelter", (c) => {
  const d: Record<string, string> = {};
  if (!/^09\d{8}$/.test(str(c.cuerpo.telefono))) d.telefono = "El teléfono debe tener 10 dígitos y empezar con 09.";
  if (Object.keys(d).length) throw validacion(d);
  const correo = str(c.cuerpo.correo);
  if (correoUsado(correo)) throw correoEnUso();
  const idSolicitud = nuevoId("v");
  verificaciones.push({ idSolicitud, tipo: "refugio", estado: "pendiente", fechaSolicitud: new Date().toISOString(), nombre: str(c.cuerpo.nombreInstitucion),
    correo, telefono: str(c.cuerpo.telefono), ubicacion: str(c.cuerpo.ubicacion), descripcion: str(c.cuerpo.descripcion), paginaWeb: str(c.cuerpo.paginaWeb),
    fechaCreacion: str(c.cuerpo.fechaCreacion) || undefined, fotoUrl: str(c.cuerpo.fotoClave) || null });
  return { estado: 201, cuerpo: { idSolicitud, mensaje: "Solicitud enviada. Un administrador la revisará." } };
});
ruta("POST", "/api/requests/verifications/shelter/photo", (c) => {
  if (!c.archivo) throw validacion({ foto: "Adjunta una imagen." });
  return { estado: 201, cuerpo: { clave: c.archivo } };
});
const ESPERA_MS = 5 * 60_000;
ruta("GET", "/api/requests/verifications/mine", (c) => {
  const u = requiere(c);
  const v = verificaciones.filter((x) => x.tipo === "rescatista" && x.idUsuario === u.idUsuario).sort((a, b) => b.fechaSolicitud.localeCompare(a.fechaSolicitud))[0];
  if (!v) return { solicitud: null };
  const { idSolicitud, tipo, estado, fechaSolicitud, fechaResolucion } = v;
  const puedeSolicitarEn = estado === "rechazada" && fechaResolucion ? new Date(new Date(fechaResolucion).getTime() + ESPERA_MS).toISOString() : null;
  return { solicitud: { idSolicitud, tipo, estado, fechaSolicitud, ...(fechaResolucion ? { fechaResolucion } : {}), puedeSolicitarEn } };
});
ruta("POST", "/api/requests/verifications/rescuer", (c) => {
  const u = requiereRol(c, "MIEMBRO");
  if (verificaciones.some((v) => v.estado === "pendiente" && v.idUsuario === u.idUsuario)) throw fallo(409, "CONFLICTO", "Ya tienes una solicitud de verificación pendiente.");
  const ultima = verificaciones.filter((v) => v.idUsuario === u.idUsuario && v.estado === "rechazada" && v.fechaResolucion).at(-1);
  if (ultima?.fechaResolucion && Date.now() - new Date(ultima.fechaResolucion).getTime() < ESPERA_MS) throw fallo(409, "CONFLICTO", "Podrás enviar una nueva solicitud en unos minutos.");
  const idSolicitud = nuevoId("v");
  verificaciones.push({ idSolicitud, tipo: "rescatista", estado: "pendiente", fechaSolicitud: new Date().toISOString(), nombre: nombreDe(u), correo: u.correo, telefono: str(u.perfil.telefono), idUsuario: u.idUsuario });
  return { estado: 201, cuerpo: { idSolicitud, tipo: "rescatista", estado: "pendiente" } };
});
ruta("GET", "/api/requests/verifications", (c) => {
  requiereRol(c, "ADMINISTRADOR");
  return verificaciones.filter((v) => v.estado === "pendiente").sort((a, b) => a.fechaSolicitud.localeCompare(b.fechaSolicitud));
});
const resolverVerificacion = (aprobar: boolean): Manejador => (c) => {
  requiereRol(c, "ADMINISTRADOR");
  const v = verificaciones.find((x) => x.idSolicitud === c.params.id);
  if (!v) throw noEncontrado("Solicitud no encontrada");
  if (v.estado !== "pendiente") throw fallo(409, "CONFLICTO", "La solicitud ya fue resuelta.");
  v.estado = aprobar ? "aprobada" : "rechazada";
  v.fechaResolucion = new Date().toISOString();
  if (aprobar && v.tipo === "rescatista") {
    const u = usuarioPorId(v.idUsuario ?? "");
    if (u) u.rol = "RESCATISTA";
  } else if (aprobar) {
    usuarios.push({ idUsuario: nuevoId("u"), correo: v.correo, contrasena: "", rol: "REFUGIO", eliminado: false, confirmado: false,
      perfil: { nombreInstitucion: v.nombre, ubicacion: v.ubicacion, telefono: v.telefono, descripcion: v.descripcion, paginaWeb: v.paginaWeb, fechaCreacion: v.fechaCreacion, fotoUrl: v.fotoUrl } });
  }
  return { estado: 204 };
};
ruta("POST", "/api/requests/verifications/:id/approve", resolverVerificacion(true));
ruta("POST", "/api/requests/verifications/:id/reject", resolverVerificacion(false));

// Recommendation --------------------------------------------------------------------------------
const requiereAdoptante = (c: Ctx) => requiereRol(c, "MIEMBRO", "RESCATISTA", "ADMINISTRADOR");
ruta("GET", "/api/recommendation/test", (c) => {
  const u = requiereAdoptante(c);
  const t = tests.get(u.idUsuario);
  if (!t) throw noEncontrado("Aún no has realizado el test.");
  return t;
});
ruta("PUT", "/api/recommendation/test", (c) => {
  const u = requiereAdoptante(c);
  const b = c.cuerpo;
  if (b.ritmo === undefined || b.dedicacion === undefined || !b.vivienda || !b.horasSolo || b.aceptaNecesidades === undefined || b.experiencia === undefined)
    throw fallo(400, "VALIDACION", "Responde todas las preguntas obligatorias.");
  if (str(b.comentario).length > 150) throw validacion({ comentario: "El comentario admite hasta 150 caracteres." });
  tests.set(u.idUsuario, b as unknown as RespuestasTest);
  return { estado: 204 };
});
ruta("DELETE", "/api/recommendation/test", (c) => {
  tests.delete(requiereAdoptante(c).idUsuario);
  return { estado: 204 };
});
ruta("GET", "/api/recommendation/recommendations", (c) => {
  const u = requiereAdoptante(c);
  const t = tests.get(u.idUsuario);
  if (!t) throw noEncontrado("Realiza el test para recibir recomendaciones.");
  return recomendar(t, c);
});

// ---- Despacho ---------------------------------------------------------------------------------

export function responder(metodo: string, url: URL, cuerpo: Record<string, unknown>, archivo?: string): Respuesta {
  const id = sesionActual();
  const usuario = id ? usuarios.find((u) => u.idUsuario === id && !u.eliminado) : undefined;
  try {
    for (const r of rutas) {
      if (r.metodo !== metodo) continue;
      const m = r.patron.exec(url.pathname);
      if (!m) continue;
      const params = Object.fromEntries(r.claves.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      const salida = r.fn({ params, consulta: url.searchParams, cuerpo, archivo, usuario });
      if (salida && typeof salida === "object" && "estado" in salida && typeof (salida as Respuesta).estado === "number") return salida as Respuesta;
      return { estado: 200, cuerpo: salida };
    }
    return { estado: 404, cuerpo: { codigo: "NO_ENCONTRADO", mensaje: "Ruta no encontrada" } };
  } catch (e) {
    if (e instanceof ErrorMock) return { estado: e.estado, cuerpo: { codigo: e.codigo, mensaje: e.mensaje, ...(e.detalles ? { detalles: e.detalles } : {}) } };
    console.error("Error en la API simulada", e);
    return { estado: 500, cuerpo: { codigo: "ERROR_INTERNO", mensaje: "Ocurrió un error inesperado." } };
  }
}
