import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { alNoAutenticado } from "../api/cliente.ts";
import { esApiError, esCancelacion } from "../api/errores.ts";
import { authApi } from "../api/servicios.ts";
import type { Usuario } from "../api/tipos.ts";
import { puede } from "../util/roles.ts";
import { marcarSalida } from "./salida.ts";
import { Contexto, nombreDe, type ValorSesion } from "./useSesion.ts";

export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [cargando, setCargando] = useState(true);
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const ubicacionRef = useRef(ubicacion);
  const usuarioRef = useRef(usuario);
  useEffect(() => {
    ubicacionRef.current = ubicacion;
    usuarioRef.current = usuario;
  });

  const recargar = useCallback(async () => {
    try {
      setUsuario(await authApi.yo());
    } catch (e) {
      if (esCancelacion(e)) return;
      // 401 = visitante; cualquier otro fallo también se trata como visitante para no bloquear el sitio.
      if (!esApiError(e) || e.estado !== 401) console.warn("No se pudo comprobar la sesión", e);
      setUsuario(null);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    let vigente = true;
    authApi
      .yo()
      .then((u) => vigente && setUsuario(u))
      .catch((e: unknown) => {
        // 401 = visitante; cualquier otro fallo también se trata como visitante para no bloquear el sitio.
        if (!esApiError(e) || e.estado !== 401) console.warn("No se pudo comprobar la sesión", e);
      })
      .finally(() => vigente && setCargando(false));
    return () => {
      vigente = false;
    };
  }, []);

  // 401 en cualquier petición: limpiar la sesión y volver al login conservando la ruta.
  useEffect(() => {
    alNoAutenticado(() => {
      const habiaSesion = usuarioRef.current !== null;
      setUsuario(null);
      const { pathname, search } = ubicacionRef.current;
      if (pathname === "/iniciar-sesion") return;
      const volver = encodeURIComponent(pathname + search);
      void navegar(`/iniciar-sesion?volver=${volver}`, {
        replace: true,
        state: { aviso: habiaSesion ? "Tu sesión expiró. Inicia sesión nuevamente." : "Inicia sesión para continuar." },
      });
    });
    return () => alNoAutenticado(null);
  }, [navegar]);

  const iniciar = useCallback(async (correo: string, contrasena: string) => {
    await authApi.login(correo, contrasena);
    const u = await authApi.yo();
    setUsuario(u);
    return u;
  }, []);

  const cerrar = useCallback(async (todas: boolean) => {
    marcarSalida();
    try {
      await authApi.logout(todas);
    } finally {
      setUsuario(null);
    }
  }, []);

  const olvidar = useCallback(() => {
    marcarSalida();
    setUsuario(null);
  }, []);

  const valor = useMemo<ValorSesion>(
    () => ({ usuario, rol: usuario?.rol, cargando, nombre: nombreDe(usuario), iniciar, cerrar, recargar, olvidar, puede }),
    [usuario, cargando, iniciar, cerrar, recargar, olvidar],
  );
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
