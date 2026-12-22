import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { limpiarSalida } from "../sesion/salida.ts";
import { useSesion } from "../sesion/useSesion.ts";
import { ETIQUETA_ROL } from "../util/formato.ts";
import { useAvisos } from "./useAvisos.ts";
import { IndicadorCarga } from "./IndicadorCarga.tsx";
import { Huella } from "./Huella.tsx";
import { Menu } from "./Menu.tsx";

const modoMock = import.meta.env.VITE_API_MOCK === "true";

function Enlace({ a, children, fin }: { a: string; children: React.ReactNode; fin?: boolean }) {
  return (
    <NavLink to={a} end={fin} className={({ isActive }) => `nav__enlace ${isActive ? "activo" : ""}`}>
      {children}
    </NavLink>
  );
}

/** Navegación: solo muestra lo que el rol actual puede hacer (manejo_roles.md §4). */
function Navegacion() {
  const { usuario, rol, puede, nombre } = useSesion();
  const { avisar } = useAvisos();
  const { cerrar } = useSesion();

  async function salir() {
    await cerrar(false).catch(() => undefined);
    avisar("Cerraste tu sesión.");
  }

  return (
    <nav className="nav" aria-label="Principal">
      <Enlace a="/" fin>Perros</Enlace>
      <Enlace a="/rescatistas">Rescatistas</Enlace>
      <Enlace a="/refugios">Refugios</Enlace>
      {(!usuario || puede.adoptar(rol)) && <Enlace a="/recomendaciones">Recomendaciones</Enlace>}
      {usuario && puede.adoptar(rol) && <Enlace a="/mis-solicitudes">Mis solicitudes</Enlace>}
      {usuario && <Enlace a="/favoritos">Favoritos</Enlace>}
      {usuario && puede.publicar(rol) && (
        <Menu titulo="Publicar">
          <Enlace a="/mis-perros">Mis perros</Enlace>
          <Enlace a="/perros/nuevo">Publicar perro</Enlace>
          <Enlace a="/solicitudes-recibidas">Solicitudes recibidas</Enlace>
        </Menu>
      )}
      {usuario && puede.administrar(rol) && (
        <Menu titulo="Administración">
          <Enlace a="/admin/verificaciones">Verificaciones</Enlace>
          <Enlace a="/admin/usuarios">Usuarios</Enlace>
          <Enlace a="/admin/perros">Perros</Enlace>
          <Enlace a="/admin/catalogos">Razas y colores</Enlace>
        </Menu>
      )}
      <span className="nav__separador" />
      {usuario ? (
        <Menu
          alineado="derecha"
          titulo={
            <>
              <span className="avatar" aria-hidden="true">{nombre.slice(0, 1).toUpperCase()}</span>
              <span className="nav__nombre">{nombre}</span>
            </>
          }
        >
          <p className="menu__rol">{rol && ETIQUETA_ROL[rol]}</p>
          <Enlace a="/cuenta">Mi cuenta</Enlace>
          <Enlace a="/cuenta/contrasena">Cambiar contraseña</Enlace>
          <Enlace a="/cuenta/correo">Cambiar correo</Enlace>
          {puede.solicitarVerificacion(rol) && <Enlace a="/verificacion">Verificarme como rescatista</Enlace>}
          <button type="button" className="nav__enlace nav__boton" onClick={salir}>
            Cerrar sesión
          </button>
        </Menu>
      ) : (
        <>
          <Enlace a="/iniciar-sesion">Iniciar sesión</Enlace>
          <Link to="/registro" className="boton boton--pequeno">Crear cuenta</Link>
        </>
      )}
    </nav>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const principal = useRef<HTMLElement>(null);
  const [menuEn, setMenuEn] = useState<string | null>(null);
  const menuAbierto = menuEn === pathname; // al navegar deja de coincidir y se cierra
  const setMenuAbierto = (v: boolean) => setMenuEn(v ? pathname : null);

  // Al cambiar de pantalla: subir y mover el foco al contenido.
  useEffect(() => {
    limpiarSalida();
    window.scrollTo(0, 0);
    principal.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="app">
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <IndicadorCarga />
      {modoMock && <p className="banda-mock">Modo demostración: los datos son de ejemplo y no se guardan en ningún servidor.</p>}
      <header className="cabecera">
        <div className="contenedor cabecera__fila">
          <Link to="/" className="marca" aria-label="Adogtame, inicio">
            <span className="marca__huella" aria-hidden="true"><Huella /></span>
            Adogtame
          </Link>
          <button
            type="button"
            className="cabecera__hamburguesa"
            aria-expanded={menuAbierto}
            aria-controls="nav-principal"
            onClick={() => setMenuAbierto(!menuAbierto)}
          >
            {menuAbierto ? "Cerrar" : "Menú"}
          </button>
          <div id="nav-principal" className={`cabecera__nav ${menuAbierto ? "abierto" : ""}`}>
            <Navegacion />
          </div>
        </div>
      </header>
      <main id="contenido" ref={principal} tabIndex={-1} className="principal">
        <div className="contenedor">
          <Outlet />
        </div>
      </main>
      {/* TODO(Fred): ADO-35 montar aquí el pie de página (src/components/Footer.tsx) con enlaces y el año. */}
    </div>
  );
}
