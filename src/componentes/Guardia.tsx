import { Navigate, Outlet, useLocation } from "react-router";
import type { Rol } from "../api/tipos.ts";
import { salidaVoluntaria } from "../sesion/salida.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { Cargando } from "./Estados.tsx";
import { Vacio } from "./Estados.tsx";
import { Link } from "react-router";

/**
 * Ruta protegida: un visitante va al login (conservando la ruta) y un rol no permitido ve un aviso.
 * Es solo comodidad: la autorización real la hace el servidor (RNF-04).
 */
export function Guardia({ roles, permitido }: { roles?: Rol[]; permitido?: (rol: Rol) => boolean }) {
  const { usuario, cargando } = useSesion();
  const { pathname, search } = useLocation();
  if (cargando) return <Cargando texto="Comprobando tu sesión…" />;
  if (!usuario) {
    if (salidaVoluntaria()) return <Navigate to="/" replace />;
    return (
      <Navigate
        to={`/iniciar-sesion?volver=${encodeURIComponent(pathname + search)}`}
        replace
        state={{ aviso: "Inicia sesión para continuar." }}
      />
    );
  }
  const ok = (roles ? roles.includes(usuario.rol) : true) && (permitido ? permitido(usuario.rol) : true);
  if (!ok) {
    return (
      <Vacio titulo="No tienes permiso para ver esta página">
        <p>Tu tipo de cuenta no incluye esta función.</p>
        <Link to="/" className="boton">Ir al inicio</Link>
      </Vacio>
    );
  }
  return <Outlet />;
}
