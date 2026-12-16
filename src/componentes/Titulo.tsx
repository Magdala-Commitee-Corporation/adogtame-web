import { useEffect, type ReactNode } from "react";

/** Encabezado de página; también actualiza el título de la pestaña. */
export function Titulo({ children, subtitulo, acciones }: { children: string; subtitulo?: ReactNode; acciones?: ReactNode }) {
  useEffect(() => {
    document.title = `${children} · Adogtame`;
  }, [children]);
  return (
    <div className="titulo-pagina">
      <div>
        <h1>{children}</h1>
        {subtitulo && <p className="titulo-pagina__sub">{subtitulo}</p>}
      </div>
      {acciones && <div className="titulo-pagina__acciones">{acciones}</div>}
    </div>
  );
}
