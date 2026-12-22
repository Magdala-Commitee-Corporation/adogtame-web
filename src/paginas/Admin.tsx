import { useState, type FormEvent } from "react";
import { authApi, dogsApi, requestsApi } from "../api/servicios.ts";
import type { DetalleCampos, ItemCatalogo, Rol, UsuarioAdmin } from "../api/tipos.ts";
import { AccionesPerro } from "../componentes/AccionesPerro.tsx";
import { useAvisos } from "../componentes/useAvisos.ts";
import { Casilla, Entrada, Seleccion } from "../componentes/Entrada.tsx";
import { Alerta, Resultado, Vacio } from "../componentes/Estados.tsx";
import { Foto } from "../componentes/Fotos.tsx";
import { RejillaPerros, TarjetaPerro } from "../componentes/TarjetaPerro.tsx";
import { Titulo } from "../componentes/Titulo.tsx";
import { useCarga } from "../hooks/useCarga.ts";
import { mensajeDe, useEnvio } from "../hooks/useEnvio.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { CORREO_VALIDO, ETIQUETA_ROL, TELEFONO_VALIDO, fechaLarga, haceAnios } from "../util/formato.ts";
import { TODOS_LOS_ROLES } from "../util/roles.ts";

export function Verificaciones() {
  const carga = useCarga((signal) => requestsApi.verificaciones({ signal }), []);
  const { confirmar, avisar } = useAvisos();
  const [ocupado, setOcupado] = useState("");

  async function resolver(id: string, nombre: string, aprobar: boolean) {
    const si = await confirmar({
      titulo: aprobar ? `¿Aprobar la solicitud de ${nombre}?` : `¿Rechazar la solicitud de ${nombre}?`,
      mensaje: aprobar
        ? "Se verificará la cuenta (o se creará la del refugio) y se enviará un correo con el resultado."
        : "Se rechazará sin indicar un motivo y se enviará un correo con el resultado. No se puede deshacer.",
      textoConfirmar: aprobar ? "Aprobar" : "Rechazar",
      peligro: !aprobar,
    });
    if (!si) return;
    setOcupado(id);
    try {
      await (aprobar ? requestsApi.aprobarVerificacion(id) : requestsApi.rechazarVerificacion(id));
      avisar(aprobar ? "Aprobaste la solicitud." : "Rechazaste la solicitud.");
    } catch (e) {
      avisar(mensajeDe(e));
    } finally {
      setOcupado("");
      carga.recargar();
    }
  }

  return (
    <>
      <Titulo subtitulo="Rescatistas y refugios que esperan una revisión.">Solicitudes de verificación</Titulo>
      <Resultado carga={carga} vacio={<Vacio titulo="No hay solicitudes pendientes" />}>
        {(l) => (
          <ul className="lista-tarjetas">
            {l.map((s) => (
              <li key={s.idSolicitud} className="solicitud">
                <div>
                  <h2>{s.nombre} <span className="insignia">{s.tipo === "refugio" ? "Refugio" : "Rescatista"}</span></h2>
                  <p className="nota">Enviada el {fechaLarga(s.fechaSolicitud)}</p>
                  <ul className="lista-simple">
                    <li>Correo: {s.correo}</li>
                    {s.telefono && <li>Teléfono: {s.telefono}</li>}
                    {s.ubicacion && <li>Dirección: {s.ubicacion}</li>}
                    {s.paginaWeb && <li>Web: {s.paginaWeb}</li>}
                    {s.fechaCreacion && <li>Creado el {fechaLarga(s.fechaCreacion)}</li>}
                    {s.descripcion && <li>{s.descripcion}</li>}
                  </ul>
                  {s.fotoUrl && <Foto clave={s.fotoUrl} alt={`Foto de ${s.nombre}`} className="solicitud__foto" />}
                </div>
                <div className="fila-acciones">
                  <button type="button" className="boton boton--pequeno" disabled={ocupado === s.idSolicitud} onClick={() => resolver(s.idSolicitud, s.nombre, true)}>Aprobar</button>
                  <button type="button" className="boton boton--peligro-suave boton--pequeno" disabled={ocupado === s.idSolicitud} onClick={() => resolver(s.idSolicitud, s.nombre, false)}>Rechazar</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Resultado>
    </>
  );
}

type Modo = { tipo: "crear" } | { tipo: "editar"; usuario: UsuarioAdmin } | null;

function FormularioUsuario({ modo, alTerminar, alCancelar }: { modo: NonNullable<Modo>; alTerminar: () => void; alCancelar: () => void }) {
  const editando = modo.tipo === "editar" ? modo.usuario : null;
  const p = editando?.perfil ?? {};
  const [rol, setRol] = useState<Rol>(editando?.rol ?? "MIEMBRO");
  const [f, setF] = useState({
    correo: editando?.correo ?? "", nombre: p.nombre ?? "", telefono: p.telefono ?? "", fechaNacimiento: p.fechaNacimiento ?? "",
    nombreInstitucion: p.nombreInstitucion ?? "", ubicacion: p.ubicacion ?? "", descripcion: p.descripcion ?? "",
  });
  const envio = useEnvio();
  const { avisar } = useAvisos();
  const esRefugio = rol === "REFUGIO";
  const cambia = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const c: DetalleCampos = {};
    if (!editando && !CORREO_VALIDO.test(f.correo)) c.correo = "Ingresa un correo válido.";
    if (!TELEFONO_VALIDO.test(f.telefono)) c.telefono = "El teléfono debe tener 10 dígitos y empezar con 09.";
    if (esRefugio) {
      if (!f.nombreInstitucion.trim()) c.nombreInstitucion = "Ingresa el nombre de la institución.";
      if (!f.ubicacion.trim()) c.ubicacion = "Ingresa la dirección.";
    } else {
      if (!f.nombre.trim()) c.nombre = "Ingresa el nombre completo.";
      if (!f.fechaNacimiento) c.fechaNacimiento = "Ingresa la fecha de nacimiento.";
      else if (f.fechaNacimiento > haceAnios(18)) c.fechaNacimiento = "Debe ser mayor de 18 años.";
    }
    if (Object.keys(c).length) return envio.setCampos(c);
    const datos = esRefugio
      ? { nombreInstitucion: f.nombreInstitucion.trim(), ubicacion: f.ubicacion.trim(), telefono: f.telefono, descripcion: f.descripcion }
      : { nombre: f.nombre.trim(), telefono: f.telefono, fechaNacimiento: f.fechaNacimiento, descripcion: f.descripcion };
    const r = await envio.ejecutar(() =>
      editando ? authApi.editarUsuario(editando.idUsuario, datos) : authApi.crearUsuario({ rol, correo: f.correo.trim(), ...datos }),
    );
    if (r.ok) {
      avisar(editando ? "Guardamos los cambios del usuario." : "Creamos la cuenta y enviamos el enlace para definir la contraseña.");
      alTerminar();
    }
  }

  return (
    <section className="caja" aria-labelledby="form-usuario">
      <h2 id="form-usuario">{editando ? `Editar a ${editando.nombre}` : "Crear usuario"}</h2>
      {envio.error && !Object.keys(envio.campos).length && <Alerta>{envio.error}</Alerta>}
      <form className="formulario" onSubmit={enviar} noValidate>
        {editando ? (
          <>
            <Entrada etiqueta="Correo (no editable)" value={editando.correo} readOnly />
            <Entrada etiqueta="Tipo de cuenta (no editable)" value={ETIQUETA_ROL[editando.rol]} readOnly />
          </>
        ) : (
          <>
            <Seleccion etiqueta="Tipo de cuenta" value={rol} onChange={(e) => setRol(e.target.value as Rol)} opciones={TODOS_LOS_ROLES.map((r) => ({ valor: r, texto: ETIQUETA_ROL[r] }))} ayuda="Rescatistas y refugios quedan verificados. La persona recibirá un enlace para definir su contraseña." />
            <Entrada etiqueta="Correo electrónico" type="email" required value={f.correo} onChange={cambia("correo")} error={envio.campos.correo} />
          </>
        )}
        {esRefugio ? (
          <>
            <Entrada etiqueta="Nombre de la institución" required value={f.nombreInstitucion} onChange={cambia("nombreInstitucion")} error={envio.campos.nombreInstitucion} />
            <Entrada etiqueta="Dirección" required value={f.ubicacion} onChange={cambia("ubicacion")} error={envio.campos.ubicacion} />
          </>
        ) : (
          <>
            <Entrada etiqueta="Nombre completo" required maxLength={120} value={f.nombre} onChange={cambia("nombre")} error={envio.campos.nombre} />
            <Entrada etiqueta="Fecha de nacimiento" type="date" required max={haceAnios(18)} value={f.fechaNacimiento} onChange={cambia("fechaNacimiento")} error={envio.campos.fechaNacimiento} />
          </>
        )}
        <Entrada etiqueta="Teléfono" type="tel" inputMode="numeric" required maxLength={10} value={f.telefono} onChange={cambia("telefono")} error={envio.campos.telefono} />
        <div className="fila-acciones">
          <button type="button" className="boton boton--secundario" onClick={alCancelar}>Cancelar</button>
          <button className="boton" disabled={envio.enviando}>{envio.enviando ? "Guardando…" : editando ? "Guardar cambios" : "Crear usuario"}</button>
        </div>
      </form>
    </section>
  );
}

export function Usuarios() {
  const { usuario } = useSesion();
  const { confirmar, avisar } = useAvisos();
  const [q, setQ] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [eliminados, setEliminados] = useState(true);
  const [modo, setModo] = useState<Modo>(null);
  const carga = useCarga((signal) => authApi.usuarios({ q: busqueda, incluirEliminados: eliminados }, { signal }), [busqueda, eliminados]);

  async function eliminar(u: UsuarioAdmin) {
    const si = await confirmar({
      titulo: `¿Eliminar a ${u.nombre}?`,
      mensaje: "Se ocultarán sus perros, se rechazarán sus solicitudes pendientes y se borrará su test. Podrás restaurar la cuenta más adelante.",
      textoConfirmar: "Eliminar usuario",
      peligro: true,
    });
    if (!si) return;
    try { await authApi.eliminarUsuario(u.idUsuario); avisar("Eliminamos la cuenta."); } catch (e) { avisar(mensajeDe(e)); }
    carga.recargar();
  }
  async function restaurar(u: UsuarioAdmin) {
    const si = await confirmar({ titulo: `¿Restaurar a ${u.nombre}?`, mensaje: "La cuenta volverá a funcionar con el mismo tipo y sus perros volverán a mostrarse.", textoConfirmar: "Restaurar" });
    if (!si) return;
    try { await authApi.restaurarUsuario(u.idUsuario); avisar("Restauramos la cuenta."); } catch (e) { avisar(mensajeDe(e)); }
    carga.recargar();
  }

  return (
    <>
      <Titulo subtitulo="Crea, edita, elimina y restaura cuentas." acciones={<button type="button" className="boton" onClick={() => setModo({ tipo: "crear" })}>Crear usuario</button>}>
        Usuarios
      </Titulo>
      {modo && <FormularioUsuario key={modo.tipo === "editar" ? modo.usuario.idUsuario : "nuevo"} modo={modo} alCancelar={() => setModo(null)} alTerminar={() => { setModo(null); carga.recargar(); }} />}
      <form className="barra-busqueda" role="search" onSubmit={(e) => { e.preventDefault(); setBusqueda(q); }}>
        <Entrada etiqueta="Buscar por nombre o correo" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <Casilla etiqueta="Incluir eliminados" checked={eliminados} onChange={(e) => setEliminados(e.target.checked)} />
        <button className="boton">Buscar</button>
      </form>
      <Resultado carga={carga} vacio={<Vacio titulo="No encontramos usuarios" />}>
        {(l) => (
          <div className="tabla-envoltura">
            <table className="tabla">
              <thead><tr><th scope="col">Nombre</th><th scope="col">Correo</th><th scope="col">Tipo</th><th scope="col">Estado</th><th scope="col"><span className="solo-lectores">Acciones</span></th></tr></thead>
              <tbody>
                {l.map((u) => (
                  <tr key={u.idUsuario}>
                    <td data-etiqueta="Nombre">{u.nombre}</td>
                    <td data-etiqueta="Correo">{u.correo}</td>
                    <td data-etiqueta="Tipo">{ETIQUETA_ROL[u.rol]}</td>
                    <td data-etiqueta="Estado">{u.eliminado ? <span className="insignia insignia--peligro">Eliminado</span> : "Activo"}</td>
                    <td className="tabla__acciones">
                      {!u.eliminado && <button type="button" className="boton boton--secundario boton--pequeno" onClick={() => setModo({ tipo: "editar", usuario: u })}>Editar</button>}
                      {u.eliminado ? (
                        <button type="button" className="boton boton--secundario boton--pequeno" onClick={() => restaurar(u)}>Restaurar</button>
                      ) : u.idUsuario !== usuario?.idUsuario ? (
                        <button type="button" className="boton boton--peligro-suave boton--pequeno" onClick={() => eliminar(u)}>Eliminar</button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Resultado>
    </>
  );
}

export function PerrosAdmin() {
  const [q, setQ] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const carga = useCarga(async (signal) => (await dogsApi.listar({ q: busqueda, incluirEliminados: true }, { signal })).items, [busqueda]);
  return (
    <>
      <Titulo subtitulo="Todos los perros, incluidos los adoptados y eliminados. Solo puedes eliminar, no editar.">Perros</Titulo>
      <form className="barra-busqueda" role="search" onSubmit={(e) => { e.preventDefault(); setBusqueda(q); }}>
        <Entrada etiqueta="Buscar por nombre" type="search" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="boton">Buscar</button>
      </form>
      <Resultado carga={carga} vacio={<Vacio titulo="No encontramos perros" />}>
        {(l) => (
          <RejillaPerros>
            {l.map((p) => (
              <TarjetaPerro key={p.idPerro} perro={p} favorito={false} acciones={!p.eliminado ? <AccionesPerro perro={p} comoAdmin alTerminar={carga.recargar} /> : undefined} />
            ))}
          </RejillaPerros>
        )}
      </Resultado>
    </>
  );
}

function SeccionCatalogo({ tipo, titulo }: { tipo: "raza" | "color"; titulo: string }) {
  const carga = useCarga((signal) => (tipo === "raza" ? dogsApi.razas({ signal }) : dogsApi.colores({ signal })), [tipo]);
  const { confirmar, avisar } = useAvisos();
  const [nuevo, setNuevo] = useState("");
  const [editando, setEditando] = useState<{ id: number; nombre: string } | null>(null);
  const envio = useEnvio();

  async function agregar(e: FormEvent) {
    e.preventDefault();
    if (!nuevo.trim()) return envio.setCampos({ nombre: "Ingresa un nombre." });
    const r = await envio.ejecutar(() => dogsApi.crearCatalogo(tipo, nuevo.trim()));
    if (r.ok) { setNuevo(""); avisar("Agregamos el valor."); carga.recargar(); }
  }
  async function guardar(i: ItemCatalogo, cambios: { nombre?: string; activo?: boolean }) {
    try {
      await dogsApi.editarCatalogo(tipo, i.id, { nombre: cambios.nombre ?? i.nombre, activo: cambios.activo ?? i.activo });
      setEditando(null);
      avisar("Guardamos el cambio.");
    } catch (e) { avisar(mensajeDe(e)); }
    carga.recargar();
  }
  async function eliminar(i: ItemCatalogo) {
    const si = await confirmar({ titulo: `¿Eliminar «${i.nombre}»?`, mensaje: "Un valor en uso no puede eliminarse; en ese caso solo puedes desactivarlo.", textoConfirmar: "Eliminar", peligro: true });
    if (!si) return;
    try { await dogsApi.eliminarCatalogo(tipo, i.id); avisar("Eliminamos el valor."); } catch (e) { avisar(mensajeDe(e)); }
    carga.recargar();
  }

  return (
    <section className="caja" aria-labelledby={`cat-${tipo}`}>
      <h2 id={`cat-${tipo}`}>{titulo}</h2>
      <form className="barra-busqueda" onSubmit={agregar} noValidate>
        <Entrada etiqueta={`Nueva ${tipo}`} value={nuevo} maxLength={tipo === "raza" ? 60 : 40} onChange={(e) => setNuevo(e.target.value)} error={envio.campos.nombre ?? (envio.error && !Object.keys(envio.campos).length ? envio.error : undefined)} />
        <button className="boton" disabled={envio.enviando}>Agregar</button>
      </form>
      <Resultado carga={carga} vacio={<Vacio titulo="Aún no hay valores" />}>
        {(l) => (
          <ul className="lista-catalogo">
            {l.map((i) => (
              <li key={i.id}>
                {editando?.id === i.id ? (
                  <form className="barra-busqueda" onSubmit={(e) => { e.preventDefault(); void guardar(i, { nombre: editando.nombre.trim() }); }}>
                    <Entrada etiqueta="Nombre" value={editando.nombre} onChange={(e) => setEditando({ id: i.id, nombre: e.target.value })} autoFocus />
                    <button className="boton boton--pequeno">Guardar</button>
                    <button type="button" className="boton boton--secundario boton--pequeno" onClick={() => setEditando(null)}>Cancelar</button>
                  </form>
                ) : (
                  <>
                    <span className="lista-catalogo__nombre">{i.nombre} {!i.activo && <span className="insignia">Inactivo</span>}</span>
                    <span className="fila-acciones">
                      <button type="button" className="boton boton--secundario boton--pequeno" onClick={() => setEditando({ id: i.id, nombre: i.nombre })}>Renombrar</button>
                      <button type="button" className="boton boton--secundario boton--pequeno" onClick={() => guardar(i, { activo: !i.activo })}>{i.activo ? "Desactivar" : "Activar"}</button>
                      <button type="button" className="boton boton--peligro-suave boton--pequeno" onClick={() => eliminar(i)}>Eliminar</button>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Resultado>
    </section>
  );
}

export function Catalogos() {
  return (
    <>
      <Titulo subtitulo="Solo los valores activos se ofrecen al publicar un perro.">Razas y colores</Titulo>
      <SeccionCatalogo tipo="raza" titulo="Razas" />
      <SeccionCatalogo tipo="color" titulo="Colores" />
    </>
  );
}
