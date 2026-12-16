/**
 * Todas las rutas de API que usa el frontend, en un solo archivo.
 * Siguen adog_MS.md §3.3, §4.3, §5.3, §5.4 y §6.3 con el prefijo `/api/<servicio>`
 * (el Router de CloudFront quita ese prefijo antes de llegar a cada servicio).
 * Verificadas contra los servicios desplegados en dev (README de cada microservicio).
 */

const AUTH = "/api/auth";
const DOGS = "/api/dogs";
const REQ = "/api/requests";
const REC = "/api/recommendation";

export const rutas = {
  auth: {
    registro: `${AUTH}/register`, // POST RF-05
    confirmarCorreo: `${AUTH}/email/confirm`, // POST RF-05
    reenviarConfirmacion: `${AUTH}/email/resend`, // POST RF-05 { correo } -> 204 siempre
    login: `${AUTH}/login`, // POST RF-07
    logout: `${AUTH}/logout`, // POST RF-34 { todas }
    olvidoContrasena: `${AUTH}/password/forgot`, // POST RF-08
    restablecerContrasena: `${AUTH}/password/reset`, // POST RF-08
    definirContrasena: `${AUTH}/password/define`, // POST RF-25, RF-26
    cambiarContrasena: `${AUTH}/me/password`, // PUT RF-10
    yo: `${AUTH}/me`, // GET, PUT (RF-09), DELETE (RF-11)
    fotoPerfil: `${AUTH}/me/photo`, // POST RF-09 multipart `file` -> cuenta con perfil.fotoUrl
    cambiarCorreo: `${AUTH}/me/email`, // POST RF-31
    confirmarCambioCorreo: `${AUTH}/me/email/confirm`, // POST RF-31
    rescatistas: `${AUTH}/rescuers`, // GET RF-03
    refugios: `${AUTH}/shelters`, // GET RF-03
    usuarioPublico: (id: string) => `${AUTH}/users/${id}`, // GET RF-03, RF-04
    usuarios: `${AUTH}/users`, // GET (RF-27) y POST (RF-26), administrador
    usuario: (id: string) => `${AUTH}/users/${id}`, // PUT RF-27, DELETE RF-28
    restaurarUsuario: (id: string) => `${AUTH}/users/${id}/restore`, // POST RF-28
  },
  dogs: {
    listado: DOGS, // GET RF-01 (admin: ?incluirEliminados=true, RF-29), POST RF-19
    perro: (id: string) => `${DOGS}/${id}`, // GET RF-02, PUT RF-20, DELETE RF-21
    fotosTemporales: `${DOGS}/photos`, // POST multipart `file` -> { clave } en tmp/; luego `fotos: [clave]` al crear o editar
    fotosDePerro: (id: string) => `${DOGS}/${id}/photos`, // POST RF-20
    estado: (id: string) => `${DOGS}/${id}/status`, // PUT RF-23
    favorito: (id: string) => `${DOGS}/${id}/favorite`, // PUT y DELETE RF-12
    favoritos: `${DOGS}/favorites`, // GET RF-33
    mios: `${DOGS}/mine`, // GET RF-32
    razas: `${DOGS}/catalogs/breeds`, // GET, POST RF-30
    raza: (id: string | number) => `${DOGS}/catalogs/breeds/${id}`, // PUT, DELETE
    colores: `${DOGS}/catalogs/colors`,
    color: (id: string | number) => `${DOGS}/catalogs/colors/${id}`,
  },
  requests: {
    adopciones: `${REQ}/adoptions`, // POST RF-16
    misAdopciones: `${REQ}/adoptions/mine`, // GET RF-17
    cancelarAdopcion: (id: string) => `${REQ}/adoptions/${id}/cancel`, // POST RF-18
    adopcionesRecibidas: `${REQ}/adoptions/received`, // GET RF-22
    aceptarAdopcion: (id: string) => `${REQ}/adoptions/${id}/accept`, // POST RF-22
    rechazarAdopcion: (id: string) => `${REQ}/adoptions/${id}/reject`, // POST RF-22
    verificacionRefugio: `${REQ}/verifications/shelter`, // POST RF-06
    fotoRefugio: `${REQ}/verifications/shelter/photo`, // POST multipart `foto` -> { clave } para `fotoClave`
    verificacionRescatista: `${REQ}/verifications/rescuer`, // POST RF-24
    miVerificacion: `${REQ}/verifications/mine`, // GET -> { solicitud: null | {...} }
    verificaciones: `${REQ}/verifications`, // GET RF-25
    aprobarVerificacion: (id: string) => `${REQ}/verifications/${id}/approve`, // POST RF-25
    rechazarVerificacion: (id: string) => `${REQ}/verifications/${id}/reject`, // POST RF-25
  },
  recommendation: {
    test: `${REC}/test`, // GET, PUT (RF-13, RF-15), DELETE (RF-15)
    recomendaciones: `${REC}/recommendations`, // GET RF-14
  },
} as const;

/** Prefijo público de las fotos (servidas por CloudFront desde S3). */
export const PREFIJO_FOTOS = "/fotos/";
