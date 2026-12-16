import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { authApi, dogsApi, requestsApi } from "../api/servicios.ts";
import type { DetalleCampos } from "../api/tipos.ts";
import { useAvisos } from "../componentes/useAvisos.ts";
import { AreaTexto, Entrada } from "../componentes/Entrada.tsx";
import { Alerta, Resultado, Vacio } from "../componentes/Estados.tsx";
import { SelectorFoto } from "../componentes/SelectorFoto.tsx";
import { RejillaPerros, TarjetaPerro } from "../componentes/TarjetaPerro.tsx";
import { Titulo } from "../componentes/Titulo.tsx";
import { useCarga } from "../hooks/useCarga.ts";
import { mensajeDe, useEnvio } from "../hooks/useEnvio.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { CORREO_VALIDO, ETIQUETA_ROL_LARGA, TELEFONO_VALIDO, errorContrasena, fechaLarga, haceAnios, hoyISO } from "../util/formato.ts";

export function MiCuenta() {
  const { usuario, rol, puede, recargar, cerrar, olvidar } = useSesion();
  const { confirmar, avisar } = useAvisos();
  const navegar = useNavigate();
  const esRefugio = rol === "REFUGIO";
  const p = usuario?.perfil ?? {};
  const [f, setF] = useState({
    nombre: p.nombre ?? "", nombreInstitucion: p.nombreInstitucion ?? "", ubicacion: p.ubicacion ?? "",
    telefono: p.telefono ?? "", fechaNacimiento: p.fechaNacimiento ?? "", descripcion: p.descripcion ?? "",
    fechaCreacion: p.fechaCreacion ?? "", paginaWeb: p.paginaWeb ?? "",
  });
  const envio = useEnvio();
  const cambia = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const [errorCuenta, setErrorCuenta] = useState("");

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const c: DetalleCampos = {};
    if (esRefugio) {
      if (!f.nombreInstitucion.trim()) c.nombreInstitucion = "Ingresa el nombre de la institución.";
      if (!f.ubicacion.trim()) c.ubicacion = "Ingresa la dirección.";
      if (f.paginaWeb && !/^https?:\/\//.test(f.paginaWeb)) c.paginaWeb = "La página web debe empezar con http:// o https://.";
    } else {
      if (!f.nombre.trim()) c.nombre = "Ingresa tu nombre completo.";
      if (!f.fechaNacimiento) c.fechaNacimiento = "Ingresa tu fecha de nacimiento.";
      else if (f.fechaNacimiento > haceAnios(18)) c.fechaNacimiento = "Debes ser mayor de 18 años.";
    }
    if (!TELEFONO_VALIDO.test(f.telefono)) c.telefono = "El teléfono debe tener 10 dígitos y empezar con 09.";
    if (Object.keys(c).length) return envio.setCampos(c);
    const cuerpo = esRefugio
      ? { nombreInstitucion: f.nombreInstitucion.trim(), ubicacion: f.ubicacion.trim(), telefono: f.telefono, descripcion: f.descripcion, fechaCreacion: f.fechaCreacion || null, paginaWeb: f.paginaWeb || null }
      : { nombre: f.nombre.trim(), telefono: f.telefono, fechaNacimiento: f.fechaNacimiento, descripcion: f.descripcion };
    const r = await envio.ejecutar(() => authApi.actualizarPerfil(cuerpo));
    if (r.ok) {
      await recargar();
      avisar("Guardamos los cambios de tu perfil.");
    }
  }

  async function salir(todas: boolean) {
    if (todas) {
      const si = await confirmar({ titulo: "¿Cerrar sesión en todos tus dispositivos?", mensaje: "Tendrás que volver a iniciar sesión en cada uno de ellos, incluido este.", textoConfirmar: "Cerrar todas las sesiones" });
      if (!si) return;
    }
    try {
      await cerrar(todas);
      avisar(todas ? "Cerramos tus sesiones en todos los dispositivos." : "Cerraste tu sesión.");
    } catch (e) {
      setErrorCuenta(mensajeDe(e));
    }
  }

  async function eliminar() {
    const si = await confirmar({
      titulo: "¿Eliminar tu cuenta?",
      mensaje: (
        <>
          <p>Al eliminar tu cuenta:</p>
          <ul>
            <li>tus perros dejarán de mostrarse;</li>
            <li>tus solicitudes pendientes se rechazarán;</li>
            <li>se borrará tu test de recomendaciones.</li>
          </ul>
          <p>No podrás volver a iniciar sesión y el correo no podrá usarse en otra cuenta.</p>
        </>
      ),
      textoConfirmar: "Sí, eliminar mi cuenta",
      peligro: true,
    });
    if (!si) return;
    try {
      await authApi.eliminarCuenta();
      olvidar();
      avisar("Tu cuenta fue eliminada.");
      void navegar("/");
    } catch (e) {
      setErrorCuenta(mensajeDe(e));
    }
  }

  if (!usuario) return null;
  return (
    <div className="pagina-media">
      <Titulo subtitulo={`Tipo de cuenta: ${ETIQUETA_ROL_LARGA[usuario.rol]}`}>Mi cuenta</Titulo>
      {errorCuenta && <Alerta>{errorCuenta}</Alerta>}
      <section className="caja" aria-labelledby="datos">
        <h2 id="datos">Mis datos</h2>
        {envio.error && !Object.keys(envio.campos).length && <Alerta>{envio.error}</Alerta>}
        <form className="formulario" onSubmit={guardar} noValidate>
          <SelectorFoto
            etiqueta="Foto de perfil"
            ayuda="JPG, PNG o WebP de hasta 2 MB."
            actual={usuario.perfil.fotoUrl}
            redonda
            alSubir={async (a) => {
              await authApi.subirFotoPerfil(a);
              await recargar();
              avisar("Actualizamos tu foto de perfil.");
            }}
          />
          <Entrada etiqueta="Correo electrónico" value={usuario.correo} readOnly ayuda={<>Para cambiarlo, usa <Link to="/cuenta/correo">Cambiar correo</Link>.</>} />
          {esRefugio ? (
            <>
              <Entrada etiqueta="Nombre de la institución" required maxLength={120} value={f.nombreInstitucion} onChange={cambia("nombreInstitucion")} error={envio.campos.nombreInstitucion} />
              <Entrada etiqueta="Dirección" required maxLength={255} value={f.ubicacion} onChange={cambia("ubicacion")} error={envio.campos.ubicacion} />
              <Entrada etiqueta="Fecha de creación" type="date" max={hoyISO()} value={f.fechaCreacion} onChange={cambia("fechaCreacion")} error={envio.campos.fechaCreacion} />
              <Entrada etiqueta="Página web" type="url" placeholder="https://" value={f.paginaWeb} onChange={cambia("paginaWeb")} error={envio.campos.paginaWeb} />
            </>
          ) : (
            <>
              <Entrada etiqueta="Nombre completo" required maxLength={120} value={f.nombre} onChange={cambia("nombre")} error={envio.campos.nombre} />
              <Entrada etiqueta="Fecha de nacimiento" type="date" required max={haceAnios(18)} value={f.fechaNacimiento} onChange={cambia("fechaNacimiento")} error={envio.campos.fechaNacimiento} />
            </>
          )}
          <Entrada etiqueta="Teléfono" type="tel" inputMode="numeric" required maxLength={10} value={f.telefono} onChange={cambia("telefono")} error={envio.campos.telefono} />
          <AreaTexto etiqueta="Descripción" maxLength={500} value={f.descripcion} onChange={cambia("descripcion")} error={envio.campos.descripcion} ayuda="Hasta 500 caracteres." />
          <button className="boton" disabled={envio.enviando}>{envio.enviando ? "Guardando…" : "Guardar cambios"}</button>
        </form>
      </section>

      <section className="caja" aria-labelledby="seg">
        <h2 id="seg">Seguridad</h2>
        <div className="fila-acciones">
          <Link to="/cuenta/contrasena" className="boton boton--secundario">Cambiar contraseña</Link>
          <Link to="/cuenta/correo" className="boton boton--secundario">Cambiar correo</Link>
        </div>
        <h3>Cerrar sesión</h3>
        <div className="fila-acciones">
          <button type="button" className="boton boton--secundario" onClick={() => salir(false)}>En este dispositivo</button>
          <button type="button" className="boton boton--secundario" onClick={() => salir(true)}>En todos mis dispositivos</button>
        </div>
      </section>

      {puede.solicitarVerificacion(rol) && (
        <section className="caja" aria-labelledby="verif">
          <h2 id="verif">¿Rescatas perros?</h2>
          <p>Solicita que verifiquemos tu cuenta como rescatista para aparecer en el listado de rescatistas.</p>
          <Link to="/verificacion" className="boton boton--secundario">Solicitar verificación</Link>
        </section>
      )}

      {puede.eliminarCuenta(rol) && (
        <section className="caja caja--peligro" aria-labelledby="elim">
          <h2 id="elim">Eliminar cuenta</h2>
          <p>Se ocultarán tus perros, se rechazarán tus solicitudes pendientes y se borrará tu test. Esta acción no se puede deshacer por tu cuenta.</p>
          <button type="button" className="boton boton--peligro" onClick={eliminar}>Eliminar mi cuenta</button>
        </section>
      )}
    </div>
  );
}

export function CambiarContrasena() {
  const [f, setF] = useState({ actual: "", nueva: "", repetir: "" });
  const envio = useEnvio();
  const { avisar } = useAvisos();
  const cambia = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const c: DetalleCampos = {};
    if (!f.actual) c.contrasenaActual = "Ingresa tu contraseña actual.";
    const ec = errorContrasena(f.nueva);
    if (ec) c.contrasenaNueva = ec;
    if (f.repetir !== f.nueva) c.repetir = "Las contraseñas no coinciden.";
    if (Object.keys(c).length) return envio.setCampos(c);
    const r = await envio.ejecutar(() => authApi.cambiarContrasena(f.actual, f.nueva));
    if (r.ok) {
      setF({ actual: "", nueva: "", repetir: "" });
      avisar("Cambiaste tu contraseña. Las demás sesiones abiertas se cerraron.");
    }
  }
  return (
    <div className="pagina-estrecha">
      <p className="migas"><Link to="/cuenta">← Mi cuenta</Link></p>
      <Titulo subtitulo="Al cambiarla se cierran tus otras sesiones; esta se mantiene.">Cambiar contraseña</Titulo>
      {envio.error && !Object.keys(envio.campos).length && <Alerta>{envio.error}</Alerta>}
      <form className="formulario" onSubmit={enviar} noValidate>
        <Entrada etiqueta="Contraseña actual" type="password" autoComplete="current-password" required value={f.actual} onChange={cambia("actual")} error={envio.campos.contrasenaActual} />
        <Entrada etiqueta="Contraseña nueva" type="password" autoComplete="new-password" required ayuda="Mínimo 8 caracteres, con letras y números." value={f.nueva} onChange={cambia("nueva")} error={envio.campos.contrasenaNueva} />
        <Entrada etiqueta="Repite la contraseña nueva" type="password" autoComplete="new-password" required value={f.repetir} onChange={cambia("repetir")} error={envio.campos.repetir} />
        <button className="boton" disabled={envio.enviando}>{envio.enviando ? "Guardando…" : "Cambiar contraseña"}</button>
      </form>
    </div>
  );
}

export function CambiarCorreo() {
  const { usuario } = useSesion();
  const [f, setF] = useState({ contrasena: "", correo: "" });
  const [enviado, setEnviado] = useState("");
  const envio = useEnvio();

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const c: DetalleCampos = {};
    if (!f.contrasena) c.contrasenaActual = "Ingresa tu contraseña actual.";
    if (!CORREO_VALIDO.test(f.correo)) c.correoNuevo = "Ingresa un correo válido.";
    else if (f.correo.toLowerCase() === usuario?.correo.toLowerCase()) c.correoNuevo = "El nuevo correo es igual al actual.";
    if (Object.keys(c).length) return envio.setCampos(c);
    const r = await envio.ejecutar(() => authApi.cambiarCorreo(f.contrasena, f.correo.trim()));
    if (r.ok) setEnviado(f.correo);
  }
  return (
    <div className="pagina-estrecha">
      <p className="migas"><Link to="/cuenta">← Mi cuenta</Link></p>
      <Titulo subtitulo="Tu correo solo cambia cuando abras el enlace que enviaremos al correo nuevo.">Cambiar correo</Titulo>
      {enviado ? (
        <Alerta tipo="exito">Enviamos un enlace de confirmación a <strong>{enviado}</strong>. Mientras no lo abras, seguirás usando <strong>{usuario?.correo}</strong>.</Alerta>
      ) : (
        <>
          {envio.error && !Object.keys(envio.campos).length && <Alerta>{envio.error}</Alerta>}
          <form className="formulario" onSubmit={enviar} noValidate>
            <Entrada etiqueta="Correo actual" value={usuario?.correo ?? ""} readOnly />
            <Entrada etiqueta="Correo nuevo" type="email" required value={f.correo} onChange={(e) => setF({ ...f, correo: e.target.value })} error={envio.campos.correoNuevo ?? envio.campos.correo} />
            <Entrada etiqueta="Contraseña actual" type="password" autoComplete="current-password" required value={f.contrasena} onChange={(e) => setF({ ...f, contrasena: e.target.value })} error={envio.campos.contrasenaActual} />
            <button className="boton" disabled={envio.enviando}>{envio.enviando ? "Enviando…" : "Enviar enlace de confirmación"}</button>
          </form>
        </>
      )}
    </div>
  );
}

export function Favoritos() {
  const carga = useCarga((signal) => dogsApi.favoritos({ signal }), []);
  return (
    <>
      <Titulo subtitulo="Del último que guardaste al primero.">Mis favoritos</Titulo>
      <Resultado
        carga={carga}
        vacio={<Vacio titulo="Aún no tienes favoritos"><p>Toca el corazón en un perro para guardarlo aquí.</p><Link to="/" className="boton">Ver perros</Link></Vacio>}
      >
        {(l) => (
          <RejillaPerros>
            {l.map((p) => (
              <TarjetaPerro key={p.idPerro} perro={{ ...p, esFavorito: true }} alCambiarFavorito={(fav) => !fav && carga.setDatos((a) => a?.filter((x) => x.idPerro !== p.idPerro))} />
            ))}
          </RejillaPerros>
        )}
      </Resultado>
    </>
  );
}

export function SolicitarVerificacion() {
  const { recargar } = useSesion();
  const estado = useCarga((signal) => requestsApi.miVerificacion({ signal }), []);
  const envio = useEnvio();
  const { confirmar } = useAvisos();
  const [ahora] = useState(() => Date.now());

  async function enviar() {
    const si = await confirmar({
      titulo: "¿Solicitar la verificación?",
      mensaje: "Un administrador revisará tu solicitud. Mientras tanto puedes seguir publicando y adoptando.",
      textoConfirmar: "Enviar solicitud",
    });
    if (!si) return;
    const r = await envio.ejecutar(() => requestsApi.solicitarRescatista());
    if (r.ok) estado.recargar();
  }

  return (
    <div className="pagina-estrecha">
      <p className="migas"><Link to="/cuenta">← Mi cuenta</Link></p>
      <Titulo subtitulo="Para personas que rescatan y publican perros con regularidad.">Verificarme como rescatista</Titulo>
      <Resultado carga={estado} esVacio={() => false}>
        {(s) => {
          const espera = s?.estado === "rechazada" && s.puedeSolicitarEn && new Date(s.puedeSolicitarEn).getTime() > ahora;
          if (s?.estado === "pendiente") {
            return <Alerta tipo="info">Tu solicitud del {fechaLarga(s.fechaSolicitud)} está pendiente. Te avisaremos por correo cuando un administrador la resuelva.</Alerta>;
          }
          if (s?.estado === "aprobada") {
            return (
              <>
                <Alerta tipo="exito">Tu solicitud fue aprobada: ya eres rescatista verificado.</Alerta>
                <p><button type="button" className="boton" onClick={() => void recargar()}>Actualizar mi cuenta</button></p>
              </>
            );
          }
          return (
            <>
              {s?.estado === "rechazada" && (
                <Alerta tipo="info">
                  Tu solicitud anterior fue rechazada{s.fechaResolucion ? ` el ${fechaLarga(s.fechaResolucion)}` : ""}.
                  {espera ? " Podrás enviar una nueva en unos minutos." : " Puedes enviar una nueva."}
                </Alerta>
              )}
              {envio.error && <Alerta>{envio.error}</Alerta>}
              <p>Al ser verificado aparecerás en el listado de rescatistas con una insignia. Conservas todas las funciones de tu cuenta actual.</p>
              <button type="button" className="boton" onClick={enviar} disabled={envio.enviando}>{envio.enviando ? "Enviando…" : "Solicitar verificación"}</button>
            </>
          );
        }}
      </Resultado>
    </div>
  );
}
