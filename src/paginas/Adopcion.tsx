import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError } from "../api/errores.ts";
import { recApi, requestsApi } from "../api/servicios.ts";
import type { RespuestasTest, SolicitudAdopcion } from "../api/tipos.ts";
import { useAvisos } from "../componentes/useAvisos.ts";
import { Alerta, Cargando, ErrorCarga, Resultado, Vacio } from "../componentes/Estados.tsx";
import { Foto } from "../componentes/Fotos.tsx";
import { RejillaPerros, TarjetaPerro } from "../componentes/TarjetaPerro.tsx";
import { Titulo } from "../componentes/Titulo.tsx";
import { useCarga } from "../hooks/useCarga.ts";
import { mensajeDe, useEnvio } from "../hooks/useEnvio.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { ETIQUETA_ESTADO_SOLICITUD, fechaLarga } from "../util/formato.ts";

// Textos del módulo de recomendación (adog_REC.md §9.4)
const MSG_REC_01 = "Inicia sesión para ver qué perros van contigo.";
const MSG_REC_02 =
  "Guardaremos tus respuestas para recomendarte perros. Una IA las usará, sin tu nombre ni datos de contacto, para elegir y explicar las recomendaciones; no escribas datos personales en el comentario. Las recomendaciones son orientativas.";
const MSG_REC_03 = "Por ahora no hay perros que cumplan tus condiciones. Realiza el test nuevamente o explora el listado de perros.";
const MSG_REC_04 = "No pudimos guardar tus respuestas. Inténtalo de nuevo.";
const MSG_REC_05 = "Se eliminarán tus respuestas. ¿Continuar?";
const MSG_REC_06 = "Responde todas las preguntas obligatorias.";

type Valor = string | number | boolean;
interface Opcion { valor: Valor; texto: string }

function Pregunta({ numero, texto, nombre, opciones, valor, alCambiar }: {
  numero: number; texto: string; nombre: string; opciones: Opcion[]; valor: Valor | undefined; alCambiar: (v: Valor) => void;
}) {
  return (
    <fieldset className="pregunta">
      <legend><span className="pregunta__n">{numero}</span> {texto}</legend>
      <div className="opciones">
        {opciones.map((o) => {
          const id = `${nombre}-${String(o.valor)}`;
          return (
            <div key={id} className="opcion">
              <input type="radio" id={id} name={nombre} checked={valor === o.valor} onChange={() => alCambiar(o.valor)} />
              <label htmlFor={id}>{o.texto}</label>
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

type Borrador = Partial<Omit<RespuestasTest, "comentario">> & { comentario: string };

export function TestPagina() {
  const existente = useCarga(async (signal) => {
    try {
      return await recApi.obtenerTest({ signal });
    } catch (e) {
      if (e instanceof ApiError && e.estado === 404) return null;
      throw e;
    }
  }, []);
  if (existente.error) return <ErrorCarga error={existente.error} alReintentar={existente.recargar} />;
  if (existente.datos === undefined) return <Cargando />;
  return <TestFormulario existente={existente.datos} />;
}

function TestFormulario({ existente }: { existente: RespuestasTest | null }) {
  const navegar = useNavigate();
  const [paso, setPaso] = useState(0); // 0 = aviso de privacidad, 1 y 2 = preguntas
  const [r, setR] = useState<Borrador>(() => ({ ...existente, comentario: existente?.comentario ?? "" }));
  const [intento, setIntento] = useState(false);
  const envio = useEnvio();
  const edicion = existente !== null;
  const set = <K extends keyof Borrador>(k: K) => (v: Valor) => setR({ ...r, [k]: v as Borrador[K] });
  const pantalla1 = r.ritmo !== undefined && r.dedicacion !== undefined && !!r.vivienda && !!r.horasSolo;
  const pantalla2 = r.aceptaNecesidades !== undefined && r.experiencia !== undefined;
  const comentarioLargo = r.comentario.length > 150;

  async function guardar() {
    setIntento(true);
    if (!pantalla1 || !pantalla2 || comentarioLargo) return;
    const cuerpo = { ...r, comentario: r.comentario.trim() || undefined } as RespuestasTest;
    const res = await envio.ejecutar(() => recApi.guardarTest(cuerpo));
    if (res.ok) void navegar("/recomendaciones");
  }

  return (
    <div className="pagina-media">
      <Titulo subtitulo={edicion ? "Cambia tus respuestas y generaremos nuevas recomendaciones." : "Son 7 preguntas y toma menos de 2 minutos."}>
        {edicion ? "Cambiar mis respuestas" : "Test de estilo de vida"}
      </Titulo>
      {paso === 0 && (
        <section className="caja caja--aviso" aria-labelledby="priv">
          <h2 id="priv">Antes de empezar</h2>
          <p>{MSG_REC_02}</p>
          <button type="button" className="boton" onClick={() => setPaso(1)}>Entendido, empezar</button>
        </section>
      )}
      {paso > 0 && (
        <>
          <p className="progreso" aria-live="polite">Pantalla {paso} de 2</p>
          {envio.error && <Alerta>{MSG_REC_04} {envio.error}</Alerta>}
          {paso === 1 && (
            <>
              <Pregunta numero={1} nombre="ritmo" texto="¿Cómo es tu ritmo de vida?" valor={r.ritmo} alCambiar={set("ritmo")}
                opciones={[{ valor: -1, texto: "Tranquilo" }, { valor: 0, texto: "Moderado" }, { valor: 1, texto: "Activo" }]} />
              <Pregunta numero={2} nombre="dedicacion" texto="¿Cuánto tiempo y cuidado puedes dedicarle?" valor={r.dedicacion} alCambiar={set("dedicacion")}
                opciones={[{ valor: -1, texto: "Poco" }, { valor: 0, texto: "Normal" }, { valor: 1, texto: "Mucho" }]} />
              <Pregunta numero={3} nombre="vivienda" texto="¿Dónde vivirá el perro?" valor={r.vivienda} alCambiar={set("vivienda")}
                opciones={[{ valor: "departamento", texto: "Departamento" }, { valor: "casa_sin_patio", texto: "Casa sin patio" }, { valor: "casa_con_patio", texto: "Casa con patio" }]} />
              <Pregunta numero={4} nombre="horasSolo" texto="¿Cuántas horas al día estaría solo?" valor={r.horasSolo} alCambiar={set("horasSolo")}
                opciones={[{ valor: "menos_4", texto: "Menos de 4" }, { valor: "entre_4_8", texto: "Entre 4 y 8" }, { valor: "mas_8", texto: "Más de 8" }]} />
              {intento && !pantalla1 && <p className="campo__error" role="alert">{MSG_REC_06}</p>}
              <div className="fila-acciones">
                <button type="button" className="boton boton--secundario" onClick={() => setPaso(0)}>Atrás</button>
                <button type="button" className="boton" onClick={() => (pantalla1 ? (setIntento(false), setPaso(2)) : setIntento(true))}>Siguiente</button>
              </div>
            </>
          )}
          {paso === 2 && (
            <>
              <Pregunta numero={5} nombre="necesidades" texto="¿Aceptarías un perro con necesidades especiales?" valor={r.aceptaNecesidades} alCambiar={set("aceptaNecesidades")}
                opciones={[{ valor: true, texto: "Sí" }, { valor: false, texto: "No" }]} />
              <Pregunta numero={6} nombre="experiencia" texto="¿Has tenido perro antes?" valor={r.experiencia} alCambiar={set("experiencia")}
                opciones={[{ valor: -1, texto: "Es mi primera vez" }, { valor: 0, texto: "He tenido alguno" }, { valor: 1, texto: "Tengo mucha experiencia" }]} />
              <div className={`campo ${comentarioLargo ? "campo--error" : ""}`}>
                <label htmlFor="comentario"><span className="pregunta__n">7</span> Cuéntanos en una frase qué buscas en un compañero (opcional)</label>
                <textarea id="comentario" rows={3} value={r.comentario} onChange={(e) => setR({ ...r, comentario: e.target.value })} aria-describedby="comentario-ayuda" />
                <p className="campo__ayuda" id="comentario-ayuda">{r.comentario.length}/150 caracteres. No escribas datos personales.</p>
                {comentarioLargo && <p className="campo__error" role="alert">El comentario admite hasta 150 caracteres.</p>}
              </div>
              {intento && !pantalla2 && <p className="campo__error" role="alert">{MSG_REC_06}</p>}
              <div className="fila-acciones">
                <button type="button" className="boton boton--secundario" onClick={() => setPaso(1)}>Atrás</button>
                <button type="button" className="boton" onClick={guardar} disabled={envio.enviando}>{envio.enviando ? "Guardando…" : "Ver mis perros"}</button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function Recomendaciones() {
  const { confirmar, avisar } = useAvisos();
  const carga = useCarga((signal) => recApi.recomendaciones({ signal }), []);
  const sinTest = carga.error instanceof ApiError && carga.error.estado === 404;

  async function eliminarTest() {
    const si = await confirmar({ titulo: "Eliminar mi test", mensaje: MSG_REC_05, textoConfirmar: "Eliminar", peligro: true });
    if (!si) return;
    try {
      await recApi.eliminarTest();
      avisar("Eliminamos tus respuestas.");
      carga.recargar();
    } catch (e) {
      avisar(mensajeDe(e));
    }
  }

  const acciones: ReactNode = (
    <div className="fila-acciones">
      <Link to="/test" className="boton boton--secundario">Cambiar mis respuestas</Link>
      <button type="button" className="boton boton--peligro-suave" onClick={eliminarTest}>Eliminar mi test</button>
    </div>
  );

  if (sinTest) {
    return (
      <Vacio titulo="Descubre qué perros van contigo">
        <p>Responde 7 preguntas sobre tu estilo de vida y te sugeriremos perros compatibles.</p>
        <Link to="/test" className="boton">Hacer el test</Link>
      </Vacio>
    );
  }
  return (
    <Resultado
      carga={carga}
      esVacio={() => false}
    >
      {(d) => d.recomendaciones.length === 0 ? (
        <>
          <Vacio titulo="Sin coincidencias por ahora"><p>{d.mensaje ?? MSG_REC_03}</p><Link to="/" className="boton">Ver perros</Link></Vacio>
          {acciones}
        </>
      ) : (
        <>
          {acciones}
          <RejillaPerros>
            {d.recomendaciones.map((x) => (
              <TarjetaPerro
                key={x.perro.idPerro}
                perro={x.perro}
                pie={
                  <div className="recomendacion">
                    <h4>Por qué encaja</h4>
                    <p>{x.porQueEncaja}</p>
                    <h4>Lo que debes saber</h4>
                    <p>{x.loQueDebesSaber}</p>
                  </div>
                }
              />
            ))}
          </RejillaPerros>
          <p className="nota">
            Estas sugerencias son orientativas.{d.fuente === "ia" && " Sugerencias generadas con IA."} <Link to="/">Ver todos los perros</Link>
          </p>
        </>
      )}
    </Resultado>
  );
}

export function RecomendacionesPagina() {
  const { usuario, rol, cargando, puede } = useSesion();
  if (cargando) return <Cargando />;
  return (
    <>
      <Titulo subtitulo="Perros compatibles con tu estilo de vida.">Recomendaciones</Titulo>
      {!usuario ? (
        <Vacio titulo={MSG_REC_01}>
          <Link to="/iniciar-sesion?volver=%2Frecomendaciones" className="boton">Iniciar sesión</Link>
        </Vacio>
      ) : !puede.adoptar(rol) ? (
        <Vacio titulo="Los refugios no realizan el test">
          <p>Las recomendaciones son para personas que desean adoptar.</p>
        </Vacio>
      ) : (
        <Recomendaciones />
      )}
    </>
  );
}

export function MisSolicitudes() {
  const carga = useCarga((signal) => requestsApi.misSolicitudes({ signal }), []);
  const { confirmar, avisar } = useAvisos();
  const [ocupado, setOcupado] = useState("");

  async function cancelar(s: SolicitudAdopcion) {
    const si = await confirmar({
      titulo: "¿Cancelar la solicitud?",
      mensaje: `Cancelarás tu solicitud para adoptar a ${s.perro.nombre}. Podrás volver a solicitarlo más adelante.`,
      textoConfirmar: "Cancelar solicitud",
      peligro: true,
    });
    if (!si) return;
    setOcupado(s.idSolicitud);
    try {
      await requestsApi.cancelar(s.idSolicitud);
      avisar("Cancelaste la solicitud.");
      carga.recargar();
    } catch (e) {
      avisar(mensajeDe(e));
      carga.recargar();
    } finally {
      setOcupado("");
    }
  }

  return (
    <>
      <Titulo subtitulo="Tus solicitudes de adopción, de la más reciente a la más antigua.">Mis solicitudes</Titulo>
      <Resultado carga={carga} vacio={<Vacio titulo="Aún no has solicitado ninguna adopción"><Link to="/" className="boton">Buscar un perro</Link></Vacio>}>
        {(l) => (
          <ul className="lista-tarjetas">
            {l.map((s) => (
              <li key={s.idSolicitud} className="fila-solicitud">
                <Foto clave={s.perro.fotoPrincipal} alt="" className="fila-solicitud__foto" />
                <div className="fila-solicitud__info">
                  <h2>{s.perro.eliminado ? s.perro.nombre : <Link to={`/perros/${s.perro.idPerro}`}>{s.perro.nombre}</Link>}</h2>
                  {s.perro.eliminado && <p className="nota">Este perro ya no está publicado.</p>}
                  <p className="nota">Solicitada el {fechaLarga(s.fechaSolicitud)}</p>
                  <span className={`estado-pill estado-pill--${s.estado}`}>{ETIQUETA_ESTADO_SOLICITUD[s.estado]}</span>
                </div>
                {s.estado === "pendiente" && (
                  <button type="button" className="boton boton--peligro-suave boton--pequeno" disabled={ocupado === s.idSolicitud} onClick={() => cancelar(s)}>
                    Cancelar
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Resultado>
    </>
  );
}
