import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router";

/** Menú desplegable accesible: botón con `aria-expanded`, se cierra con Escape, clic fuera o al navegar. */
export function Menu({ titulo, children, alineado }: { titulo: ReactNode; children: ReactNode; alineado?: "derecha" }) {
  // Se guarda la ruta en la que se abrió: al navegar deja de coincidir y el menú se cierra solo.
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const abierto = abiertoEn === pathname;
  const setAbierto = (v: boolean) => setAbiertoEn(v ? pathname : null);
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => {
      if (!raiz.current?.contains(e.target as Node)) setAbiertoEn(null);
    };
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbiertoEn(null);
    document.addEventListener("mousedown", fuera);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fuera);
      document.removeEventListener("keydown", tecla);
    };
  }, [abierto]);

  return (
    <div className="menu" ref={raiz}>
      <button type="button" className="menu__boton" aria-expanded={abierto} aria-haspopup="true" onClick={() => setAbierto(!abierto)}>
        {titulo} <span aria-hidden="true">▾</span>
      </button>
      {abierto && <div className={`menu__lista ${alineado === "derecha" ? "menu__lista--derecha" : ""}`}>{children}</div>}
    </div>
  );
}
