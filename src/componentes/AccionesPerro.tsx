import { useState } from "react";
import { Link } from "react-router";
import { dogsApi } from "../api/servicios.ts";
import type { PerroResumen } from "../api/tipos.ts";
import { mensajeDe } from "../hooks/useEnvio.ts";
import { useAvisos } from "./useAvisos.ts";

/**
 * Acciones sobre un perro: el publicador edita, cambia el estado (RF-23) y elimina (RF-21);
 * el administrador solo elimina (RF-29, RN-22). Cada acción irreversible pide confirmación.
 */
export function AccionesPerro({ perro, comoAdmin, alTerminar }: {
  perro: Pick<PerroResumen, "idPerro" | "nombre" | "estado">;
  comoAdmin?: boolean;
  alTerminar: (accion: "estado" | "eliminado") => void;
}) {
  const { confirmar, avisar } = useAvisos();
  const [ocupado, setOcupado] = useState(false);

  async function ejecutar(f: () => Promise<unknown>, ok: string, accion: "estado" | "eliminado") {
    setOcupado(true);
    try {
      await f();
      avisar(ok);
      alTerminar(accion);
    } catch (e) {
      avisar(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  async function eliminar() {
    const si = await confirmar({
      titulo: `¿Eliminar a ${perro.nombre}?`,
      mensaje: "El perro dejará de mostrarse y sus solicitudes pendientes se rechazarán. Esta acción no se puede deshacer.",
      textoConfirmar: "Sí, eliminar",
      peligro: true,
    });
    if (si) await ejecutar(() => dogsApi.eliminar(perro.idPerro), `${perro.nombre} fue eliminado.`, "eliminado");
  }

  async function cambiarEstado() {
    const aAdoptado = perro.estado === "disponible";
    const si = await confirmar({
      titulo: aAdoptado ? `¿Marcar a ${perro.nombre} como adoptado?` : `¿Volver a publicar a ${perro.nombre}?`,
      mensaje: aAdoptado
        ? "Sus solicitudes pendientes se rechazarán y dejará de aparecer en el listado público."
        : "El perro volverá a aparecer como disponible y podrá recibir solicitudes.",
      textoConfirmar: aAdoptado ? "Marcar como adoptado" : "Marcar como disponible",
    });
    if (si) {
      await ejecutar(
        () => dogsApi.cambiarEstado(perro.idPerro, aAdoptado ? "adoptado" : "disponible"),
        aAdoptado ? `${perro.nombre} quedó como adoptado.` : `${perro.nombre} vuelve a estar disponible.`,
        "estado",
      );
    }
  }

  return (
    <>
      {!comoAdmin && (
        <>
          <Link to={`/perros/${perro.idPerro}/editar`} className="boton boton--secundario boton--pequeno">Editar</Link>
          <button type="button" className="boton boton--secundario boton--pequeno" onClick={cambiarEstado} disabled={ocupado}>
            {perro.estado === "disponible" ? "Marcar adoptado" : "Marcar disponible"}
          </button>
        </>
      )}
      <button type="button" className="boton boton--peligro-suave boton--pequeno" onClick={eliminar} disabled={ocupado}>
        Eliminar
      </button>
    </>
  );
}
