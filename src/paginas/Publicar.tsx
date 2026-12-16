import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { dogsApi, requestsApi } from "../api/servicios.ts";
import type { DetalleCampos, FormularioPerro, ItemCatalogo, Perro, SolicitudRecibida } from "../api/tipos.ts";
import { AccionesPerro } from "../componentes/AccionesPerro.tsx";
import { useAvisos } from "../componentes/useAvisos.ts";
import { AreaTexto, Casilla, Entrada, Seleccion } from "../componentes/Entrada.tsx";
import { Alerta, Cargando, ErrorCarga, Resultado, Vacio } from "../componentes/Estados.tsx";
import { Foto } from "../componentes/Fotos.tsx";
import { GestorFotos, type FotoForm } from "../componentes/GestorFotos.tsx";
import { RejillaPerros, TarjetaPerro } from "../componentes/TarjetaPerro.tsx";
import { Titulo } from "../componentes/Titulo.tsx";
import { useCarga } from "../hooks/useCarga.ts";
import { mensajeDe, useEnvio } from "../hooks/useEnvio.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { ETIQUETA_ESTADO_SOLICITUD, ETIQUETA_PELAJE, ETIQUETA_SEXO, ETIQUETA_TAMANO, fechaLarga, haceAnios, hoyISO } from "../util/formato.ts";

export function MisPerros() {
  const carga = useCarga((signal) => dogsApi.mios({ signal }), []);
  return (
    <>
      <Titulo subtitulo="Disponibles y adoptados, del más reciente al más antiguo." acciones={<Link to="/perros/nuevo" className="boton">Publicar perro</Link>}>
        Mis perros
      </Titulo>
      <Resultado carga={carga} vacio={<Vacio titulo="Aún no has publicado perros"><Link to="/perros/nuevo" className="boton">Publicar mi primer perro</Link></Vacio>}>
        {(l) => (
          <RejillaPerros>
            {l.map((p) => (
              <TarjetaPerro key={p.idPerro} perro={p} favorito={false} acciones={<AccionesPerro perro={p} alTerminar={carga.recargar} />} />
            ))}
          </RejillaPerros>
        )}
      </Resultado>
    </>
  );
}

const VACIO: Omit<FormularioPerro, "fotos"> = {
  nombre: "", idRaza: 0, idColor: 0, fechaNacimiento: "", tamano: "mediano", pesoKg: 0, pelaje: "corto", sexo: "macho",
  ubicacion: "", vacunasAlDia: false, esterilizado: false, descripcion: "", caracteristicas: "", necesidadesEspeciales: "",
};

function valoresIniciales(p: Perro | null): { f: Omit<FormularioPerro, "fotos">; fotos: FotoForm[] } {
  if (!p) return { f: VACIO, fotos: [] };
  return {
    f: {
      nombre: p.nombre, idRaza: p.raza.id, idColor: p.color.id, fechaNacimiento: p.fechaNacimiento.slice(0, 10), tamano: p.tamano,
      pesoKg: p.pesoKg, pelaje: p.pelaje, sexo: p.sexo, ubicacion: p.ubicacion, vacunasAlDia: p.vacunasAlDia, esterilizado: p.esterilizado,
      descripcion: p.descripcion ?? "", caracteristicas: p.caracteristicas ?? "", necesidadesEspeciales: p.necesidadesEspeciales ?? "",
    },
    fotos: [...p.fotos].sort((a, b) => a.orden - b.orden).map((x) => ({ clave: x.clave })),
  };
}

/** Publicar (RF-19) y editar (RF-20) un perro: carga el perro y los catálogos y delega en el formulario. */
export function FormularioPerroPagina() {
  const { id } = useParams();
  const { usuario } = useSesion();
  const razas = useCarga((s) => dogsApi.razas({ signal: s }), []);
  const colores = useCarga((s) => dogsApi.colores({ signal: s }), []);
  const perro = useCarga(async (s) => (id ? dogsApi.obtener(id, { signal: s }) : null), [id]);

  const fallo = perro.error ?? razas.error ?? colores.error;
  if (fallo) return <ErrorCarga error={fallo} alReintentar={() => { perro.recargar(); razas.recargar(); colores.recargar(); }} />;
  if (perro.datos === undefined || razas.datos === undefined || colores.datos === undefined) return <Cargando />;
  if (perro.datos && usuario && perro.datos.idPublicador !== usuario.idUsuario) {
    return <Vacio titulo="No tienes permiso para editar este perro"><p>Solo su publicador puede editarlo.</p><Link to="/mis-perros" className="boton">Mis perros</Link></Vacio>;
  }
  return <FormularioPerroInterno key={id ?? "nuevo"} id={id} inicial={perro.datos} razas={razas.datos} colores={colores.datos} />;
}

function FormularioPerroInterno({ id, inicial, razas, colores }: { id?: string; inicial: Perro | null; razas: ItemCatalogo[]; colores: ItemCatalogo[] }) {
  const edicion = !!id;
  const navegar = useNavigate();
  const { avisar } = useAvisos();
  const [f, setF] = useState(() => valoresIniciales(inicial).f);
  const [fotos, setFotos] = useState<FotoForm[]>(() => valoresIniciales(inicial).fotos);
  const [subiendo, setSubiendo] = useState(false);
  const [intento, setIntento] = useState(false);
  const envio = useEnvio();

  const cambia = <K extends keyof typeof f>(k: K) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  // Solo se ofrecen valores activos; el perro que ya usa uno desactivado lo conserva.
  const opcionesCat = (l: { id: number; nombre: string; activo: boolean }[], actual: number) =>
    l.filter((x) => x.activo || x.id === actual).map((x) => ({ valor: x.id, texto: x.nombre }));

  function validar(): DetalleCampos {
    const c: DetalleCampos = {};
    if (!f.nombre.trim()) c.nombre = "Ingresa el nombre del perro.";
    if (!f.idRaza) c.idRaza = "Selecciona una raza y un color válidos.";
    if (!f.idColor) c.idColor = "Selecciona una raza y un color válidos.";
    if (!f.fechaNacimiento) c.fechaNacimiento = "Ingresa la fecha de nacimiento (o una fecha estimada).";
    else if (f.fechaNacimiento > hoyISO()) c.fechaNacimiento = "La fecha no puede ser futura.";
    else if (f.fechaNacimiento < haceAnios(20)) c.fechaNacimiento = "El perro no puede tener más de 20 años.";
    const peso = Number(f.pesoKg);
    if (!(peso >= 0.5 && peso <= 90)) c.pesoKg = "El peso debe estar entre 0,5 y 90 kg.";
    if (!f.ubicacion.trim()) c.ubicacion = "Ingresa la ubicación del perro.";
    if (fotos.length < 1) c.fotos = "Agrega al menos una foto.";
    return c;
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setIntento(true);
    const c = validar();
    if (Object.keys(c).length) return envio.setCampos(c);
    const cuerpo: FormularioPerro = {
      ...f, nombre: f.nombre.trim(), idRaza: Number(f.idRaza), idColor: Number(f.idColor), pesoKg: Number(f.pesoKg),
      ubicacion: f.ubicacion.trim(), fotos: fotos.map((x) => x.clave),
    };
    const r = await envio.ejecutar(() => (id ? dogsApi.editar(id, cuerpo) : dogsApi.crear(cuerpo)));
    if (r.ok) {
      avisar(id ? "Guardamos los cambios del perro." : `${cuerpo.nombre} ya está publicado.`);
      void navegar(r.valor?.idPerro ? `/perros/${r.valor.idPerro}` : "/mis-perros");
    }
  }
  const errores = intento && !Object.keys(envio.campos).length ? validar() : envio.campos;

  return (
    <div className="pagina-media">
      <Titulo subtitulo="Los campos con * son obligatorios.">{edicion ? "Editar perro" : "Publicar perro"}</Titulo>
      {envio.error && !Object.keys(envio.campos).length && <Alerta>{envio.error}</Alerta>}
      <form className="formulario" onSubmit={enviar} noValidate>
        <Entrada etiqueta="Nombre" required maxLength={100} value={f.nombre} onChange={cambia("nombre")} error={errores.nombre} />
        <div className="formulario__fila">
          <Seleccion etiqueta="Raza" required placeholder="Selecciona" value={f.idRaza || ""} onChange={cambia("idRaza")} opciones={opcionesCat(razas, f.idRaza)} error={errores.idRaza} />
          <Seleccion etiqueta="Color" required placeholder="Selecciona" value={f.idColor || ""} onChange={cambia("idColor")} opciones={opcionesCat(colores, f.idColor)} error={errores.idColor} />
        </div>
        <Entrada etiqueta="Fecha de nacimiento" type="date" required min={haceAnios(20)} max={hoyISO()} value={f.fechaNacimiento} onChange={cambia("fechaNacimiento")} error={errores.fechaNacimiento} ayuda="Si no la conoces, ingresa una fecha estimada." />
        <div className="formulario__fila">
          <Seleccion etiqueta="Tamaño" required value={f.tamano} onChange={cambia("tamano")} opciones={Object.entries(ETIQUETA_TAMANO).map(([valor, texto]) => ({ valor, texto }))} />
          <Entrada etiqueta="Peso (kg)" type="number" inputMode="decimal" step="0.1" min={0.5} max={90} required value={f.pesoKg || ""} onChange={cambia("pesoKg")} error={errores.pesoKg} />
        </div>
        <div className="formulario__fila">
          <Seleccion etiqueta="Pelaje" required value={f.pelaje} onChange={cambia("pelaje")} opciones={Object.entries(ETIQUETA_PELAJE).map(([valor, texto]) => ({ valor, texto }))} />
          <Seleccion etiqueta="Género" required value={f.sexo} onChange={cambia("sexo")} opciones={Object.entries(ETIQUETA_SEXO).map(([valor, texto]) => ({ valor, texto }))} />
        </div>
        <Entrada etiqueta="Ubicación" required maxLength={255} value={f.ubicacion} onChange={cambia("ubicacion")} error={errores.ubicacion} />
        <Casilla etiqueta="Tiene las vacunas al día" checked={f.vacunasAlDia} onChange={(e) => setF({ ...f, vacunasAlDia: e.target.checked })} />
        <Casilla etiqueta="Está esterilizado" checked={f.esterilizado} onChange={(e) => setF({ ...f, esterilizado: e.target.checked })} />
        <AreaTexto etiqueta="Descripción" maxLength={1000} value={f.descripcion} onChange={cambia("descripcion")} error={errores.descripcion} ayuda="Hasta 1000 caracteres." />
        <AreaTexto etiqueta="Carácter y rasgos" maxLength={1000} value={f.caracteristicas} onChange={cambia("caracteristicas")} error={errores.caracteristicas} ayuda="Por ejemplo: juguetón, tranquilo con niños, convive con gatos." />
        <AreaTexto etiqueta="Necesidades especiales" maxLength={1000} value={f.necesidadesEspeciales} onChange={cambia("necesidadesEspeciales")} error={errores.necesidadesEspeciales} ayuda="Déjalo vacío si no tiene." />
        <GestorFotos fotos={fotos} alCambiar={setFotos} idPerro={id} alSubiendo={setSubiendo} error={errores.fotos} />
        <div className="fila-acciones">
          <Link to={edicion ? `/perros/${id}` : "/mis-perros"} className="boton boton--secundario">Cancelar</Link>
          <button className="boton" disabled={envio.enviando || subiendo}>{envio.enviando ? "Guardando…" : edicion ? "Guardar cambios" : "Publicar perro"}</button>
        </div>
      </form>
    </div>
  );
}

export function SolicitudesRecibidas() {
  const carga = useCarga((signal) => requestsApi.recibidas({ signal }), []);
  const { confirmar, avisar } = useAvisos();
  const [ocupado, setOcupado] = useState("");

  async function resolver(s: SolicitudRecibida, aceptar: boolean) {
    const si = await confirmar({
      titulo: aceptar ? `¿Aceptar la solicitud de ${s.solicitante.nombre}?` : `¿Rechazar la solicitud de ${s.solicitante.nombre}?`,
      mensaje: aceptar
        ? `${s.perro.nombre} quedará como adoptado y las demás solicitudes pendientes de ese perro se rechazarán.`
        : "La solicitud quedará rechazada. Esta acción no se puede deshacer.",
      textoConfirmar: aceptar ? "Aceptar solicitud" : "Rechazar solicitud",
      peligro: !aceptar,
    });
    if (!si) return;
    setOcupado(s.idSolicitud);
    try {
      await (aceptar ? requestsApi.aceptar(s.idSolicitud) : requestsApi.rechazar(s.idSolicitud));
      avisar(aceptar ? "Aceptaste la solicitud." : "Rechazaste la solicitud.");
    } catch (e) {
      avisar(mensajeDe(e));
    } finally {
      setOcupado("");
      carga.recargar();
    }
  }

  return (
    <>
      <Titulo subtitulo="Personas interesadas en adoptar tus perros.">Solicitudes recibidas</Titulo>
      <Resultado carga={carga} vacio={<Vacio titulo="Aún no recibes solicitudes"><p>Cuando alguien quiera adoptar a uno de tus perros, aparecerá aquí.</p></Vacio>}>
        {(l) => (
          <ul className="lista-tarjetas">
            {l.map((s) => (
              <li key={s.idSolicitud} className="solicitud">
                <div className="solicitud__perro">
                  <Foto clave={s.perro.fotoPrincipal} alt="" className="fila-solicitud__foto" />
                  <div>
                    <h2>{s.perro.eliminado ? s.perro.nombre : <Link to={`/perros/${s.perro.idPerro}`}>{s.perro.nombre}</Link>}</h2>
                    <p className="nota">{fechaLarga(s.fechaSolicitud)}</p>
                    <span className={`estado-pill estado-pill--${s.estado}`}>{ETIQUETA_ESTADO_SOLICITUD[s.estado]}</span>
                  </div>
                </div>
                <div className="solicitud__persona">
                  <p><strong>{s.solicitante.eliminado ? s.solicitante.nombre : <Link to={`/usuarios/${s.solicitante.idUsuario}`}>{s.solicitante.nombre}</Link>}</strong>{s.solicitante.eliminado && <span className="insignia insignia--peligro"> Cuenta eliminada</span>}</p>
                  <ul className="lista-simple">
                    {s.solicitante.telefono && <li>Teléfono: <a href={`tel:${s.solicitante.telefono}`}>{s.solicitante.telefono}</a></li>}
                    {s.solicitante.correo && <li>Correo: <a href={`mailto:${s.solicitante.correo}`}>{s.solicitante.correo}</a></li>}
                  </ul>
                  {s.mensaje && <blockquote className="mensaje">{s.mensaje}</blockquote>}
                </div>
                {s.estado === "pendiente" && (
                  <div className="fila-acciones">
                    <button type="button" className="boton boton--pequeno" disabled={ocupado === s.idSolicitud} onClick={() => resolver(s, true)}>Aceptar</button>
                    <button type="button" className="boton boton--peligro-suave boton--pequeno" disabled={ocupado === s.idSolicitud} onClick={() => resolver(s, false)}>Rechazar</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Resultado>
    </>
  );
}
