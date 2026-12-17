import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { dogsApi, authApi, requestsApi, urlFoto } from "../api/servicios.ts";
import type { FiltrosPerros, Perro, PerfilResumen } from "../api/tipos.ts";
import { AccionesPerro } from "../componentes/AccionesPerro.tsx";
import { useAvisos } from "../componentes/useAvisos.ts";
import { Entrada, Seleccion } from "../componentes/Entrada.tsx";
import { Alerta, Resultado, Vacio } from "../componentes/Estados.tsx";
import { Foto } from "../componentes/Fotos.tsx";
import { RejillaPerros, TarjetaPerro } from "../componentes/TarjetaPerro.tsx";
import { Titulo } from "../componentes/Titulo.tsx";
import { useCarga } from "../hooks/useCarga.ts";
import { mensajeDe } from "../hooks/useEnvio.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { ETIQUETA_PELAJE, ETIQUETA_ROL, ETIQUETA_SEXO, ETIQUETA_TAMANO, edadTexto, fechaLarga } from "../util/formato.ts";

const POR_PAGINA = 24;
const CLAVES_FILTRO = ["q", "raza", "color", "edad", "tamano", "sexo", "pelaje", "esterilizado", "publicadoDesde"] as const;

export function Inicio() {
  const [params, setParams] = useSearchParams();
  const filtros = Object.fromEntries(CLAVES_FILTRO.map((k) => [k, params.get(k) ?? ""])) as Record<(typeof CLAVES_FILTRO)[number], string>;
  const [borrador, setBorrador] = useState(filtros);
  const razas = useCarga((signal) => dogsApi.razas({ signal }), []);
  const colores = useCarga((signal) => dogsApi.colores({ signal }), []);
  const clave = params.toString();
  const pagina = Math.max(1, Number(params.get("pagina")) || 1);
  const perros = useCarga((signal) => dogsApi.listar({ ...(filtros as FiltrosPerros), pagina, limite: POR_PAGINA }, { signal }), [clave]);
  const irA = (n: number) => {
    const p = new URLSearchParams(params);
    if (n > 1) p.set("pagina", String(n));
    else p.delete("pagina");
    setParams(p);
  };
  const hayFiltros = CLAVES_FILTRO.some((k) => filtros[k]);
  const destacados = hayFiltros ? [] : (perros.datos?.items ?? []).filter((p) => p.fotoPrincipal && p.estado !== "adoptado").slice(0, 3);

  const set = (k: (typeof CLAVES_FILTRO)[number]) => (e: { target: { value: string } }) => setBorrador({ ...borrador, [k]: e.target.value });
  const activos = (l?: { id: number; nombre: string; activo: boolean }[]) =>
    (l ?? []).filter((x) => x.activo !== false).map((x) => ({ valor: x.id, texto: x.nombre }));

  function aplicar(e: FormEvent) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const k of CLAVES_FILTRO) if (borrador[k]) p.set(k, borrador[k]);
    setParams(p);
  }
  function limpiar() {
    setBorrador(Object.fromEntries(CLAVES_FILTRO.map((k) => [k, ""])) as typeof filtros);
    setParams(new URLSearchParams());
  }

  return (
    <>
      <section className={`hero ${hayFiltros ? "hero--compacto" : ""}`}>
        <div className="hero__texto">
          <h1>Encuentra a tu próximo mejor amigo</h1>
          <p>Perros que esperan un hogar, publicados por personas, rescatistas y refugios.</p>
        </div>
        <div className="hero__arcos" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div className="hero__arco" key={i}>
              {destacados[i] && <Foto clave={destacados[i].fotoPrincipal} alt="" />}
            </div>
          ))}
        </div>
      </section>
      <details className="filtros" open={hayFiltros}>
        <summary>Filtrar perros{hayFiltros ? " (activos)" : ""}</summary>
        <form onSubmit={aplicar} className="filtros__form">
          <Entrada etiqueta="Nombre" type="search" value={borrador.q} onChange={set("q")} />
          <Seleccion etiqueta="Raza" placeholder="Todas" value={borrador.raza} onChange={set("raza")} opciones={activos(razas.datos)} />
          <Seleccion etiqueta="Color" placeholder="Todos" value={borrador.color} onChange={set("color")} opciones={activos(colores.datos)} />
          <Seleccion etiqueta="Edad" placeholder="Cualquiera" value={borrador.edad} onChange={set("edad")} opciones={[
            { valor: "cachorro", texto: "Cachorro (menos de 1 año)" }, { valor: "joven", texto: "Joven (1 a 3 años)" },
            { valor: "adulto", texto: "Adulto (3 a 8 años)" }, { valor: "senior", texto: "Senior (más de 8 años)" }]} />
          <Seleccion etiqueta="Tamaño" placeholder="Cualquiera" value={borrador.tamano} onChange={set("tamano")} opciones={Object.entries(ETIQUETA_TAMANO).map(([valor, texto]) => ({ valor, texto }))} />
          <Seleccion etiqueta="Género" placeholder="Cualquiera" value={borrador.sexo} onChange={set("sexo")} opciones={Object.entries(ETIQUETA_SEXO).map(([valor, texto]) => ({ valor, texto }))} />
          <Seleccion etiqueta="Pelaje" placeholder="Cualquiera" value={borrador.pelaje} onChange={set("pelaje")} opciones={Object.entries(ETIQUETA_PELAJE).map(([valor, texto]) => ({ valor, texto }))} />
          <Seleccion etiqueta="Esterilizado" placeholder="Indiferente" value={borrador.esterilizado} onChange={set("esterilizado")} opciones={[{ valor: "true", texto: "Sí" }, { valor: "false", texto: "No" }]} />
          <Entrada etiqueta="Publicado desde" type="date" value={borrador.publicadoDesde} onChange={set("publicadoDesde")} />
          <div className="filtros__acciones">
            <button className="boton">Buscar</button>
            <button type="button" className="boton boton--secundario" onClick={limpiar}>Limpiar filtros</button>
          </div>
        </form>
      </details>
      <section aria-label="Resultados">
        <Resultado
          carga={perros}
          esVacio={(d) => d.items.length === 0}
          vacio={
            <Vacio titulo="No encontramos perros con esos filtros">
              <p>Prueba con otros criterios o quita algunos filtros.</p>
              {hayFiltros && <button type="button" className="boton" onClick={limpiar}>Limpiar filtros</button>}
            </Vacio>
          }
        >
          {(l) => (
            <>
              <p className="conteo">{l.total === 1 ? "1 perro disponible" : `${l.total} perros disponibles`}</p>
              <RejillaPerros>{l.items.map((p) => <TarjetaPerro key={p.idPerro} perro={p} />)}</RejillaPerros>
              {l.total > POR_PAGINA && (
                <nav className="fila-acciones" aria-label="Paginación">
                  <button type="button" className="boton boton--secundario" disabled={pagina <= 1} onClick={() => irA(pagina - 1)}>Anterior</button>
                  <span className="nota">Página {l.pagina} de {Math.ceil(l.total / l.limite)}</span>
                  <button type="button" className="boton boton--secundario" disabled={pagina * l.limite >= l.total} onClick={() => irA(pagina + 1)}>Siguiente</button>
                </nav>
              )}
            </>
          )}
        </Resultado>
      </section>
    </>
  );
}

function Dato({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="dato">
      <dt>{k}</dt>
      <dd>{v}</dd>
    </div>
  );
}

export function FichaPerro() {
  const { id = "" } = useParams();
  const { usuario, rol, puede } = useSesion();
  const navegar = useNavigate();
  const { confirmar, avisar } = useAvisos();
  const carga = useCarga((signal) => dogsApi.obtener(id, { signal }), [id, usuario?.idUsuario]);
  const [foto, setFoto] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");

  async function adoptar(p: Perro) {
    setError("");
    const si = await confirmar({
      titulo: `¿Solicitar la adopción de ${p.nombre}?`,
      mensaje: "Enviaremos al publicador un mensaje con tu nombre, tu teléfono y el enlace a tu perfil. Podrás cancelar la solicitud mientras esté pendiente.",
      textoConfirmar: "Sí, solicitar adopción",
    });
    if (!si) return;
    setOcupado(true);
    try {
      await requestsApi.solicitarAdopcion(p.idPerro);
      avisar("Solicitud enviada. Puedes seguirla en «Mis solicitudes».");
      void navegar("/mis-solicitudes");
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  async function favorito(p: Perro) {
    setOcupado(true);
    try {
      if (p.esFavorito) await dogsApi.quitarFavorito(p.idPerro);
      else await dogsApi.marcarFavorito(p.idPerro);
      carga.setDatos((a) => (a ? { ...a, esFavorito: !a.esFavorito } : a));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <Resultado carga={carga} esVacio={() => false}>
      {(p) => {
        const fotos = [...p.fotos].sort((a, b) => a.orden - b.orden);
        const propio = !!usuario && p.idPublicador === usuario.idUsuario;
        const adoptado = p.estado === "adoptado";
        const principal = fotos[Math.min(foto, fotos.length - 1)];
        return (
          <article className="ficha">
            <p className="migas"><Link to="/">← Volver al listado</Link></p>
            <Titulo>{p.nombre}</Titulo>
            <div className="ficha__insignias">
              {adoptado && <span className="insignia insignia--adoptado">Adoptado</span>}
              {p.eliminado && <span className="insignia insignia--peligro">Eliminado</span>}
            </div>
            {error && <Alerta>{error}</Alerta>}
            <div className="ficha__cuerpo">
              <div className="galeria">
                <div className="galeria__principal">
                  <Foto clave={principal?.clave} alt={`Foto de ${p.nombre}`} />
                </div>
                {fotos.length > 1 && (
                  <ul className="galeria__miniaturas" aria-label="Más fotos">
                    {fotos.map((f, i) => (
                      <li key={f.clave}>
                        <button type="button" aria-label={`Ver foto ${i + 1}`} aria-current={i === foto} onClick={() => setFoto(i)}>
                          <img src={urlFoto(f.clave) ?? ""} alt="" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="ficha__info">
                <dl className="datos">
                  <Dato k="Raza" v={p.raza.nombre} />
                  <Dato k="Color" v={p.color.nombre} />
                  <Dato k="Edad" v={edadTexto(p.fechaNacimiento)} />
                  <Dato k="Tamaño" v={`${ETIQUETA_TAMANO[p.tamano]} (${p.pesoKg} kg)`} />
                  <Dato k="Género" v={ETIQUETA_SEXO[p.sexo]} />
                  <Dato k="Pelaje" v={ETIQUETA_PELAJE[p.pelaje]} />
                  <Dato k="Ubicación" v={p.ubicacion} />
                  <Dato k="Publicado" v={fechaLarga(p.fechaPublicacion)} />
                </dl>
                <section className="caja caja--salud" aria-labelledby="salud">
                  <h2 id="salud">Información médica</h2>
                  <ul className="lista-simple">
                    <li>{p.vacunasAlDia ? "✔ Vacunas al día" : "✖ Vacunas pendientes"}</li>
                    <li>{p.esterilizado ? "✔ Esterilizado" : "✖ No esterilizado"}</li>
                    <li>{p.necesidadesEspeciales ? `Necesidades especiales: ${p.necesidadesEspeciales}` : "Sin necesidades especiales"}</li>
                  </ul>
                </section>
              </div>
            </div>
            {p.descripcion && <section><h2>Sobre {p.nombre}</h2><p className="texto-largo">{p.descripcion}</p></section>}
            {p.caracteristicas && <section><h2>Carácter</h2><p className="texto-largo">{p.caracteristicas}</p></section>}

            <section className="caja" aria-labelledby="pub">
              <h2 id="pub">Publicado por</h2>
              {p.publicador ? (
                <div className="publicador">
                  <Foto clave={p.publicador.fotoUrl} alt="" className="publicador__foto" />
                  <div>
                    <p><Link to={`/usuarios/${p.publicador.idUsuario}`}><strong>{p.publicador.nombre}</strong></Link> <span className="insignia">{ETIQUETA_ROL[p.publicador.rol]}</span></p>
                    {usuario ? (
                      <ul className="lista-simple">
                        {p.publicador.telefono && <li>Teléfono: <a href={`tel:${p.publicador.telefono}`}>{p.publicador.telefono}</a></li>}
                        {p.publicador.correo && <li>Correo: <a href={`mailto:${p.publicador.correo}`}>{p.publicador.correo}</a></li>}
                      </ul>
                    ) : (
                      <p className="nota">Inicia sesión para ver los datos de contacto. <Link to={`/iniciar-sesion?volver=${encodeURIComponent(`/perros/${p.idPerro}`)}`}>Iniciar sesión</Link></p>
                    )}
                  </div>
                </div>
              ) : <p>No se pudo cargar al publicador.</p>}
            </section>

            <div className="ficha__acciones">
              {usuario && !p.eliminado && (
                <button type="button" className="boton boton--secundario" aria-pressed={!!p.esFavorito} disabled={ocupado} onClick={() => favorito(p)}>
                  {p.esFavorito ? "♥ Quitar de favoritos" : "♡ Guardar en favoritos"}
                </button>
              )}
              {!adoptado && !p.eliminado && !propio && (usuario ? puede.adoptar(rol) : true) && (
                usuario
                  ? <button type="button" className="boton" disabled={ocupado} onClick={() => adoptar(p)}>Solicitar adopción</button>
                  : <Link className="boton" to={`/iniciar-sesion?volver=${encodeURIComponent(`/perros/${p.idPerro}`)}`}>Inicia sesión para solicitar la adopción</Link>
              )}
              {adoptado && <p className="nota">Este perro ya fue adoptado y no admite nuevas solicitudes.</p>}
              {usuario && !p.eliminado && (propio || puede.administrar(rol)) && (
                <AccionesPerro perro={p} comoAdmin={!propio} alTerminar={(a) => (a === "eliminado" ? void navegar(propio ? "/mis-perros" : "/admin/perros") : carga.recargar())} />
              )}
            </div>
          </article>
        );
      }}
    </Resultado>
  );
}

function ListadoPerfiles({ titulo, subtitulo, cargar, vacio }: { titulo: string; subtitulo: string; cargar: (s: AbortSignal) => Promise<PerfilResumen[]>; vacio: string }) {
  const carga = useCarga(cargar, []);
  return (
    <>
      <Titulo subtitulo={subtitulo}>{titulo}</Titulo>
      <Resultado carga={carga} vacio={<Vacio titulo={vacio} />}>
        {(l) => (
          <ul className="rejilla-perfiles">
            {l.map((u) => (
              <li key={u.idUsuario} className="tarjeta-perfil">
                <Foto clave={u.fotoUrl} alt="" className="tarjeta-perfil__foto" />
                <div>
                  <h2><Link to={`/usuarios/${u.idUsuario}`}>{u.nombre}</Link></h2>
                  <span className="insignia insignia--verificado">✔ {ETIQUETA_ROL[u.rol]} verificado</span>
                  {u.ubicacion && <p className="nota">{u.ubicacion}</p>}
                  {u.descripcion && <p className="recorte">{u.descripcion}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Resultado>
    </>
  );
}

export const Rescatistas = () => (
  <ListadoPerfiles titulo="Rescatistas" subtitulo="Personas verificadas que rescatan y publican perros." cargar={(signal) => authApi.rescatistas({ signal })} vacio="Aún no hay rescatistas verificados" />
);
export const Refugios = () => (
  <ListadoPerfiles titulo="Refugios" subtitulo="Instituciones verificadas con perros en adopción." cargar={(signal) => authApi.refugios({ signal })} vacio="Aún no hay refugios verificados" />
);

export function PerfilPublicoPagina() {
  const { id = "" } = useParams();
  const { usuario } = useSesion();
  const carga = useCarga((signal) => authApi.perfilPublico(id, { signal }), [id, usuario?.idUsuario]);
  return (
    <Resultado carga={carga} esVacio={() => false}>
      {(u) => (
        <>
          <Titulo subtitulo={<span className="insignia">{ETIQUETA_ROL[u.rol]}</span>}>{u.nombre}</Titulo>
          <section className="caja publicador">
            <Foto clave={u.fotoUrl} alt="" className="publicador__foto" />
            <div>
              {u.descripcion && <p className="texto-largo">{u.descripcion}</p>}
              {u.ubicacion && <p>Ubicación: {u.ubicacion}</p>}
              {u.paginaWeb && <p>Web: <a href={u.paginaWeb} rel="noopener noreferrer">{u.paginaWeb}</a></p>}
              {usuario ? (
                <ul className="lista-simple">
                  {u.telefono && <li>Teléfono: <a href={`tel:${u.telefono}`}>{u.telefono}</a></li>}
                  {u.correo && <li>Correo: <a href={`mailto:${u.correo}`}>{u.correo}</a></li>}
                </ul>
              ) : (
                <p className="nota">Inicia sesión para ver los datos de contacto. <Link to={`/iniciar-sesion?volver=${encodeURIComponent(`/usuarios/${u.idUsuario}`)}`}>Iniciar sesión</Link></p>
              )}
            </div>
          </section>
          <h2>Perros publicados</h2>
          {u.perros.length === 0 ? (
            <Vacio titulo="Todavía no tiene perros publicados" />
          ) : (
            <RejillaPerros>{u.perros.map((p) => <TarjetaPerro key={p.idPerro} perro={p} />)}</RejillaPerros>
          )}
        </>
      )}
    </Resultado>
  );
}
