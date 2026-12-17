import { useState } from "react";
import { Link } from "react-router";
import { dogsApi } from "../api/servicios.ts";
import type { PerroResumen } from "../api/tipos.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { ETIQUETA_SEXO, ETIQUETA_TAMANO, edadTexto } from "../util/formato.ts";
import { useAvisos } from "./useAvisos.ts";
import { Foto } from "./Fotos.tsx";
import { mensajeDe } from "../hooks/useEnvio.ts";

interface Props {
  perro: PerroResumen;
  /** Botón de favorito (solo con sesión). */
  favorito?: boolean;
  /** Se llama tras cambiar el favorito. */
  alCambiarFavorito?: (esFavorito: boolean) => void;
  acciones?: React.ReactNode;
  pie?: React.ReactNode;
}

export function TarjetaPerro({ perro, favorito = true, alCambiarFavorito, acciones, pie }: Props) {
  const { usuario } = useSesion();
  const { avisar } = useAvisos();
  const [esFav, setEsFav] = useState(!!perro.esFavorito);
  const [ocupado, setOcupado] = useState(false);

  async function alternar() {
    setOcupado(true);
    try {
      if (esFav) await dogsApi.quitarFavorito(perro.idPerro);
      else await dogsApi.marcarFavorito(perro.idPerro);
      setEsFav(!esFav);
      alCambiarFavorito?.(!esFav);
    } catch (e) {
      avisar(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  const adoptado = perro.estado === "adoptado";
  return (
    <article className="tarjeta-perro">
      <Link to={`/perros/${perro.idPerro}`} className="tarjeta-perro__enlace" aria-label={`Ver a ${perro.nombre}`}>
        <div className="tarjeta-perro__foto">
          <Foto clave={perro.fotoPrincipal} alt={`Foto de ${perro.nombre}`} />
          {adoptado && <span className="insignia insignia--adoptado">Adoptado</span>}
          {perro.eliminado && <span className="insignia insignia--peligro insignia--segunda">Eliminado</span>}
        </div>
      </Link>
      {favorito && usuario && (
        <button
          type="button"
          className={`tarjeta-perro__fav ${esFav ? "activo" : ""}`}
          aria-pressed={esFav}
          aria-label={esFav ? `Quitar a ${perro.nombre} de favoritos` : `Guardar a ${perro.nombre} en favoritos`}
          disabled={ocupado}
          onClick={alternar}
        >
          <span aria-hidden="true">{esFav ? "♥" : "♡"}</span>
        </button>
      )}
      <div className="tarjeta-perro__cuerpo">
        <h3>
          <Link to={`/perros/${perro.idPerro}`}>{perro.nombre}</Link>
        </h3>
        {perro.raza && <p className="tarjeta-perro__raza">{perro.raza.nombre}</p>}
        <ul className="tarjeta-perro__datos">
          {[edadTexto(perro.fechaNacimiento), ETIQUETA_TAMANO[perro.tamano], ETIQUETA_SEXO[perro.sexo]].filter(Boolean).map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
        {pie}
        {acciones && <div className="tarjeta-perro__acciones">{acciones}</div>}
      </div>
    </article>
  );
}

export function RejillaPerros({ children }: { children: React.ReactNode }) {
  return <div className="rejilla-perros">{children}</div>;
}
