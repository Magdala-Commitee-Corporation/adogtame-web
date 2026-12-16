import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router";
import { authApi, requestsApi } from "../api/servicios.ts";
import type { DetalleCampos } from "../api/tipos.ts";
import { Alerta, Cargando } from "../componentes/Estados.tsx";
import { Entrada } from "../componentes/Entrada.tsx";
import { SelectorFoto } from "../componentes/SelectorFoto.tsx";
import { Titulo } from "../componentes/Titulo.tsx";
import { mensajeDe, useEnvio } from "../hooks/useEnvio.ts";
import { limpiarSalida } from "../sesion/salida.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { rutaSegura } from "../util/navegacion.ts";
import { CORREO_VALIDO, TELEFONO_VALIDO, errorContrasena, haceAnios, hoyISO } from "../util/formato.ts";

const modoMock = import.meta.env.VITE_API_MOCK === "true";

const CUENTAS_DEMO = [
  ["Persona", "persona@demo.test"],
  ["Rescatista", "rescatista@demo.test"],
  ["Refugio", "refugio@demo.test"],
  ["Administrador", "admin@demo.test"],
];

export function IniciarSesion() {
  const { iniciar, usuario } = useSesion();
  const [params] = useSearchParams();
  const ubicacion = useLocation();
  const navegar = useNavigate();
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const envio = useEnvio();
  const reenvio = useEnvio();
  const [reenviado, setReenviado] = useState(false);
  const aviso = (ubicacion.state as { aviso?: string } | null)?.aviso;
  const destino = rutaSegura(params.get("volver"));

  useEffect(() => {
    limpiarSalida();
    if (usuario) void navegar(destino, { replace: true });
  }, [usuario, destino, navegar]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const campos: DetalleCampos = {};
    if (!CORREO_VALIDO.test(correo)) campos.correo = "Ingresa un correo válido.";
    if (!contrasena) campos.contrasena = "Ingresa tu contraseña.";
    if (Object.keys(campos).length) return envio.setCampos(campos);
    setReenviado(false);
    const r = await envio.ejecutar(() => iniciar(correo.trim(), contrasena));
    if (r.ok) void navegar(destino, { replace: true });
  }

  // El servicio responde 401 con el mismo código para los dos casos; solo el mensaje distingue el correo sin confirmar.
  const sinConfirmar = !!envio.error && /confirmar tu correo/i.test(envio.error);
  async function reenviar() {
    const r = await reenvio.ejecutar(() => authApi.reenviarConfirmacion(correo.trim()));
    if (r.ok) setReenviado(true);
  }

  return (
    <div className="pagina-estrecha">
      <Titulo subtitulo="Entra para guardar favoritos, adoptar o publicar perros.">Iniciar sesión</Titulo>
      {aviso && <Alerta tipo="info">{aviso}</Alerta>}
      {envio.error && (
        <Alerta>
          {envio.error}
          {sinConfirmar && (
            <>
              {" "}
              {reenviado ? (
                <strong>Te enviamos un nuevo enlace de confirmación.</strong>
              ) : (
                <button type="button" className="boton boton--secundario boton--pequeno" onClick={reenviar} disabled={reenvio.enviando}>
                  {reenvio.enviando ? "Enviando…" : "Reenviar correo de confirmación"}
                </button>
              )}
              {reenvio.error && <span className="campo__error"> {reenvio.error}</span>}
            </>
          )}
        </Alerta>
      )}
      <form className="formulario" onSubmit={enviar} noValidate>
        <Entrada etiqueta="Correo electrónico" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} error={envio.campos.correo} />
        <Entrada etiqueta="Contraseña" type="password" autoComplete="current-password" required value={contrasena} onChange={(e) => setContrasena(e.target.value)} error={envio.campos.contrasena} />
        <button className="boton boton--ancho" disabled={envio.enviando}>{envio.enviando ? "Entrando…" : "Iniciar sesión"}</button>
      </form>
      <p className="enlaces-formulario">
        <Link to="/recuperar-contrasena">¿Olvidaste tu contraseña?</Link>
        <span>¿Aún no tienes cuenta? <Link to="/registro">Regístrate</Link></span>
        <span>¿Eres un refugio? <Link to="/registro-refugio">Solicita tu registro</Link></span>
      </p>
      {modoMock && (
        <section className="caja caja--demo" aria-label="Cuentas de demostración">
          <h2>Cuentas de demostración</h2>
          <p>Contraseña de todas: <code>Demo1234</code></p>
          <div className="chips">
            {CUENTAS_DEMO.map(([rol, c]) => (
              <button key={c} type="button" className="boton boton--secundario boton--pequeno" onClick={() => { setCorreo(c); setContrasena("Demo1234"); }}>
                {rol}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export function Registro() {
  const [f, setF] = useState({ nombre: "", correo: "", telefono: "", fechaNacimiento: "", contrasena: "", repetir: "" });
  const [hecho, setHecho] = useState(false);
  const envio = useEnvio();
  const cambia = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const c: DetalleCampos = {};
    if (!f.nombre.trim()) c.nombre = "Ingresa tu nombre completo.";
    if (f.nombre.length > 120) c.nombre = "El nombre admite hasta 120 caracteres.";
    if (!CORREO_VALIDO.test(f.correo)) c.correo = "Ingresa un correo válido.";
    if (!TELEFONO_VALIDO.test(f.telefono)) c.telefono = "El teléfono debe tener 10 dígitos y empezar con 09.";
    if (!f.fechaNacimiento) c.fechaNacimiento = "Ingresa tu fecha de nacimiento.";
    else if (f.fechaNacimiento > haceAnios(18)) c.fechaNacimiento = "Debes ser mayor de 18 años.";
    const ec = errorContrasena(f.contrasena);
    if (ec) c.contrasena = ec;
    if (f.repetir !== f.contrasena) c.repetir = "Las contraseñas no coinciden.";
    if (Object.keys(c).length) return envio.setCampos(c);
    const r = await envio.ejecutar(() =>
      authApi.registrar({ nombre: f.nombre.trim(), correo: f.correo.trim(), telefono: f.telefono, fechaNacimiento: f.fechaNacimiento, contrasena: f.contrasena }),
    );
    if (r.ok) setHecho(true);
  }

  if (hecho) {
    return (
      <div className="pagina-estrecha">
        <Titulo>Revisa tu correo</Titulo>
        <Alerta tipo="exito">Te enviamos un enlace de confirmación a <strong>{f.correo}</strong>. Debes confirmarlo antes de iniciar sesión.</Alerta>
        <p><Link to="/iniciar-sesion" className="boton">Ir a iniciar sesión</Link></p>
      </div>
    );
  }
  return (
    <div className="pagina-estrecha">
      <Titulo subtitulo="Crea tu cuenta para adoptar o publicar perros.">Crear cuenta</Titulo>
      {envio.error && !Object.keys(envio.campos).length && <Alerta>{envio.error}</Alerta>}
      <form className="formulario" onSubmit={enviar} noValidate>
        <Entrada etiqueta="Nombre completo" autoComplete="name" required maxLength={120} value={f.nombre} onChange={cambia("nombre")} error={envio.campos.nombre} />
        <Entrada etiqueta="Correo electrónico" type="email" autoComplete="email" required value={f.correo} onChange={cambia("correo")} error={envio.campos.correo} />
        <Entrada etiqueta="Teléfono" type="tel" inputMode="numeric" autoComplete="tel" required maxLength={10} ayuda="10 dígitos, empieza con 09." value={f.telefono} onChange={cambia("telefono")} error={envio.campos.telefono} />
        <Entrada etiqueta="Fecha de nacimiento" type="date" required max={haceAnios(18)} autoComplete="bday" value={f.fechaNacimiento} onChange={cambia("fechaNacimiento")} error={envio.campos.fechaNacimiento} ayuda="Debes ser mayor de 18 años." />
        <Entrada etiqueta="Contraseña" type="password" autoComplete="new-password" required ayuda="Mínimo 8 caracteres, con letras y números." value={f.contrasena} onChange={cambia("contrasena")} error={envio.campos.contrasena} />
        <Entrada etiqueta="Repite la contraseña" type="password" autoComplete="new-password" required value={f.repetir} onChange={cambia("repetir")} error={envio.campos.repetir} />
        <button className="boton boton--ancho" disabled={envio.enviando}>{envio.enviando ? "Creando cuenta…" : "Crear cuenta"}</button>
      </form>
      <p className="enlaces-formulario">
        <span>¿Ya tienes cuenta? <Link to="/iniciar-sesion">Inicia sesión</Link></span>
        <span>¿Eres un refugio? <Link to="/registro-refugio">Solicita tu registro</Link></span>
      </p>
    </div>
  );
}

export function RegistroRefugio() {
  const [f, setF] = useState({ nombreInstitucion: "", correo: "", telefono: "", ubicacion: "", descripcion: "", fechaCreacion: "", paginaWeb: "" });
  const [hecho, setHecho] = useState(false);
  const [fotoClave, setFotoClave] = useState("");
  const envio = useEnvio();
  const cambia = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const c: DetalleCampos = {};
    if (!f.nombreInstitucion.trim()) c.nombreInstitucion = "Ingresa el nombre de la institución.";
    if (!CORREO_VALIDO.test(f.correo)) c.correo = "Ingresa un correo válido.";
    if (!TELEFONO_VALIDO.test(f.telefono)) c.telefono = "El teléfono debe tener 10 dígitos y empezar con 09.";
    if (!f.ubicacion.trim()) c.ubicacion = "Ingresa la dirección.";
    if (f.paginaWeb && !/^https?:\/\//.test(f.paginaWeb)) c.paginaWeb = "La página web debe empezar con http:// o https://.";
    if (f.fechaCreacion && f.fechaCreacion > hoyISO()) c.fechaCreacion = "La fecha no puede ser futura.";
    if (Object.keys(c).length) return envio.setCampos(c);
    const cuerpo: Record<string, unknown> = { ...f, correo: f.correo.trim() };
    for (const k of ["descripcion", "fechaCreacion", "paginaWeb"]) if (!cuerpo[k]) delete cuerpo[k];
    if (fotoClave) cuerpo.fotoClave = fotoClave;
    const r = await envio.ejecutar(() => requestsApi.solicitarRefugio(cuerpo));
    if (r.ok) setHecho(true);
  }

  if (hecho) {
    return (
      <div className="pagina-estrecha">
        <Titulo>Solicitud enviada</Titulo>
        <Alerta tipo="exito">
          Recibimos la solicitud de <strong>{f.nombreInstitucion}</strong>. Un administrador la revisará y te avisaremos por correo a {f.correo}. Tu cuenta se creará cuando sea aprobada.
        </Alerta>
        <p><Link to="/" className="boton">Volver al inicio</Link></p>
      </div>
    );
  }
  return (
    <div className="pagina-estrecha">
      <Titulo subtitulo="Un administrador revisa cada solicitud. La cuenta se crea solo cuando se aprueba.">Solicitar registro como refugio</Titulo>
      {envio.error && !Object.keys(envio.campos).length && <Alerta>{envio.error}</Alerta>}
      <form className="formulario" onSubmit={enviar} noValidate>
        <Entrada etiqueta="Nombre de la institución" required maxLength={120} value={f.nombreInstitucion} onChange={cambia("nombreInstitucion")} error={envio.campos.nombreInstitucion} />
        <Entrada etiqueta="Correo electrónico" type="email" required value={f.correo} onChange={cambia("correo")} error={envio.campos.correo} />
        <Entrada etiqueta="Teléfono" type="tel" inputMode="numeric" required maxLength={10} ayuda="10 dígitos, empieza con 09." value={f.telefono} onChange={cambia("telefono")} error={envio.campos.telefono} />
        <Entrada etiqueta="Dirección" required maxLength={255} value={f.ubicacion} onChange={cambia("ubicacion")} error={envio.campos.ubicacion} />
        <Entrada etiqueta="Fecha de creación de la institución" type="date" max={hoyISO()} value={f.fechaCreacion} onChange={cambia("fechaCreacion")} error={envio.campos.fechaCreacion} />
        <Entrada etiqueta="Página web" type="url" placeholder="https://" value={f.paginaWeb} onChange={cambia("paginaWeb")} error={envio.campos.paginaWeb} />
        <SelectorFoto
          etiqueta="Foto del refugio (opcional)"
          ayuda="JPG, PNG o WebP de hasta 2 MB."
          alSubir={async (a) => setFotoClave((await requestsApi.subirFotoRefugio(a)).clave)}
        />
        <div className="campo">
          <label htmlFor="desc-ref">Descripción</label>
          <textarea id="desc-ref" rows={4} maxLength={500} value={f.descripcion} onChange={cambia("descripcion")} />
          <p className="campo__ayuda">Hasta 500 caracteres.</p>
        </div>
        <button className="boton boton--ancho" disabled={envio.enviando}>{envio.enviando ? "Enviando…" : "Enviar solicitud"}</button>
      </form>
    </div>
  );
}

export function RecuperarContrasena() {
  const [correo, setCorreo] = useState("");
  const [hecho, setHecho] = useState(false);
  const envio = useEnvio();

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (!CORREO_VALIDO.test(correo)) return envio.setCampos({ correo: "Ingresa un correo válido." });
    const r = await envio.ejecutar(() => authApi.olvidoContrasena(correo.trim()));
    if (r.ok) setHecho(true);
  }

  return (
    <div className="pagina-estrecha">
      <Titulo subtitulo="Te enviaremos un enlace válido por 10 minutos.">Recuperar contraseña</Titulo>
      {hecho ? (
        <Alerta tipo="exito">Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada.</Alerta>
      ) : (
        <>
          {envio.error && !envio.campos.correo && <Alerta>{envio.error}</Alerta>}
          <form className="formulario" onSubmit={enviar} noValidate>
            <Entrada etiqueta="Correo electrónico" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} error={envio.campos.correo} />
            <button className="boton boton--ancho" disabled={envio.enviando}>{envio.enviando ? "Enviando…" : "Enviar enlace"}</button>
          </form>
        </>
      )}
      <p className="enlaces-formulario"><Link to="/iniciar-sesion">Volver a iniciar sesión</Link></p>
    </div>
  );
}

/** Restablecer (RF-08) y definir contraseña (RF-25, RF-26): mismo formulario, distinta operación. */
function FormularioNuevaContrasena({ titulo, subtitulo, enviar: llamar, exito }: {
  titulo: string; subtitulo: string; exito: string; enviar: (token: string, contrasena: string) => Promise<unknown>;
}) {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [c, setC] = useState("");
  const [r, setR] = useState("");
  const [hecho, setHecho] = useState(false);
  const envio = useEnvio();

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const campos: DetalleCampos = {};
    const ec = errorContrasena(c);
    if (ec) campos.contrasena = ec;
    if (r !== c) campos.repetir = "Las contraseñas no coinciden.";
    if (Object.keys(campos).length) return envio.setCampos(campos);
    const res = await envio.ejecutar(() => llamar(token, c));
    if (res.ok) setHecho(true);
  }

  if (!token) {
    return (
      <div className="pagina-estrecha">
        <Titulo>{titulo}</Titulo>
        <Alerta>El enlace no es válido. Revisa que lo hayas copiado completo o solicita uno nuevo.</Alerta>
        <p><Link to="/recuperar-contrasena">Solicitar un enlace nuevo</Link></p>
      </div>
    );
  }
  return (
    <div className="pagina-estrecha">
      <Titulo subtitulo={subtitulo}>{titulo}</Titulo>
      {hecho ? (
        <>
          <Alerta tipo="exito">{exito}</Alerta>
          <p><Link to="/iniciar-sesion" className="boton">Iniciar sesión</Link></p>
        </>
      ) : (
        <>
          {envio.error && !Object.keys(envio.campos).length && (
            <Alerta>{envio.error} <Link to="/recuperar-contrasena">Solicitar un enlace nuevo</Link></Alerta>
          )}
          <form className="formulario" onSubmit={enviar} noValidate>
            <Entrada etiqueta="Nueva contraseña" type="password" autoComplete="new-password" required ayuda="Mínimo 8 caracteres, con letras y números." value={c} onChange={(e) => setC(e.target.value)} error={envio.campos.contrasena} />
            <Entrada etiqueta="Repite la contraseña" type="password" autoComplete="new-password" required value={r} onChange={(e) => setR(e.target.value)} error={envio.campos.repetir} />
            <button className="boton boton--ancho" disabled={envio.enviando}>{envio.enviando ? "Guardando…" : "Guardar contraseña"}</button>
          </form>
        </>
      )}
    </div>
  );
}

export const RestablecerContrasena = () => (
  <FormularioNuevaContrasena
    titulo="Restablecer contraseña"
    subtitulo="Elige una contraseña nueva. Se cerrarán tus sesiones abiertas."
    exito="Tu contraseña se actualizó. Ya puedes iniciar sesión."
    enviar={authApi.restablecerContrasena}
  />
);

export const DefinirContrasena = () => (
  <FormularioNuevaContrasena
    titulo="Define tu contraseña"
    subtitulo="Este enlace también confirma tu correo."
    exito="Listo, tu contraseña quedó definida y tu correo confirmado. Ya puedes iniciar sesión."
    enviar={authApi.definirContrasena}
  />
);

/** Confirma un enlace de un solo uso al abrir la página (el token viene en la URL). */
function ConfirmacionPorEnlace({ titulo, exito, accion, despues }: {
  titulo: string; exito: string; accion: (token: string) => Promise<unknown>; despues?: () => void;
}) {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [estado, setEstado] = useState<"cargando" | "ok" | "error">(token ? "cargando" : "error");
  const [mensaje, setMensaje] = useState(token ? "" : "El enlace no es válido.");
  const lanzado = useRef(false);
  const { usuario } = useSesion();

  useEffect(() => {
    if (!token || lanzado.current) return;
    lanzado.current = true; // el enlace es de un solo uso: no se debe enviar dos veces
    accion(token)
      .then(() => { setEstado("ok"); despues?.(); })
      .catch((e: unknown) => { setEstado("error"); setMensaje(mensajeDe(e)); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <div className="pagina-estrecha">
      <Titulo>{titulo}</Titulo>
      {estado === "cargando" && <Cargando texto="Confirmando…" />}
      {estado === "ok" && <Alerta tipo="exito">{exito}</Alerta>}
      {estado === "error" && <Alerta>{mensaje} El enlace pudo haber expirado o ya haberse usado.</Alerta>}
      {estado !== "cargando" && (
        <p>
          <Link to={usuario ? "/cuenta" : "/iniciar-sesion"} className="boton">{usuario ? "Ir a mi cuenta" : "Iniciar sesión"}</Link>
        </p>
      )}
    </div>
  );
}

export const ConfirmarCorreo = () => (
  <ConfirmacionPorEnlace titulo="Confirmar correo" exito="Tu correo quedó confirmado. Ya puedes iniciar sesión." accion={authApi.confirmarCorreo} />
);

export function ConfirmarCambioCorreo() {
  const { recargar } = useSesion();
  return (
    <ConfirmacionPorEnlace
      titulo="Confirmar cambio de correo"
      exito="Tu correo se actualizó correctamente."
      accion={authApi.confirmarCambioCorreo}
      despues={() => void recargar()}
    />
  );
}
