import { useId, useRef, useState } from "react";
import { mensajeDe } from "../hooks/useEnvio.ts";
import { Foto } from "./Fotos.tsx";

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;

/**
 * Elige una sola foto (JPG, PNG o WebP de hasta 2 MB), la valida y la sube con `alSubir`.
 * `actual` es la clave ya guardada; mientras tanto se muestra la vista previa local.
 */
export function SelectorFoto({ etiqueta, ayuda, actual, alSubir, redonda }: {
  etiqueta: string;
  ayuda?: string;
  actual?: string | null;
  alSubir: (archivo: File) => Promise<void>;
  redonda?: boolean;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [vista, setVista] = useState<string | null>(null);
  const [subiendo, setSubiendo] = useState(false);
  const [error, setError] = useState("");

  async function elegir(archivo?: File) {
    if (!archivo) return;
    setError("");
    if (!TIPOS.includes(archivo.type)) return setError("Solo se admiten imágenes JPG, PNG o WebP.");
    if (archivo.size > MAX_BYTES) return setError("La imagen pesa más de 2 MB.");
    setSubiendo(true);
    try {
      await alSubir(archivo);
      setVista(URL.createObjectURL(archivo));
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setSubiendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  return (
    <div className="campo selector-foto">
      <span className="selector-foto__etiqueta">{etiqueta}</span>
      <div className="selector-foto__fila">
        {vista ? (
          <img className={`foto selector-foto__vista ${redonda ? "selector-foto__vista--redonda" : ""}`} src={vista} alt="Vista previa de la foto" />
        ) : (
          <Foto clave={actual} alt={actual ? "Foto actual" : "Sin foto"} className={`selector-foto__vista ${redonda ? "selector-foto__vista--redonda" : ""}`} />
        )}
        <div>
          <input ref={entrada} id={id} className="solo-lectores-foco" type="file" accept={TIPOS.join(",")} disabled={subiendo} onChange={(e) => void elegir(e.target.files?.[0])} />
          <label htmlFor={id} className={`boton boton--secundario boton--pequeno ${subiendo ? "boton--inactivo" : ""}`}>
            {subiendo ? "Subiendo…" : vista || actual ? "Cambiar foto" : "Elegir foto"}
          </label>
          {ayuda && <p className="campo__ayuda">{ayuda}</p>}
        </div>
      </div>
      {error && <p className="campo__error" role="alert">{error}</p>}
    </div>
  );
}
