import { useEffect, useId, useRef, useState } from "react";
import { dogsApi, urlFoto } from "../api/servicios.ts";
import { mensajeDe } from "../hooks/useEnvio.ts";

export interface FotoForm {
  clave: string;
  /** Vista previa local; si falta, se usa la URL pública de la clave. */
  vista?: string;
}

const TIPOS = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2 * 1024 * 1024;
export const MAX_FOTOS = 5;

/**
 * Subida de fotos una por una (RF-19): cada archivo se envía a la API apenas se elige y el formulario
 * guarda solo las claves devueltas. De 1 a 5 fotos; la primera es la principal.
 */
export function GestorFotos({ fotos, alCambiar, idPerro, error, alSubiendo }: {
  fotos: FotoForm[];
  alCambiar: (f: FotoForm[]) => void;
  idPerro?: string;
  error?: string;
  alSubiendo?: (subiendo: boolean) => void;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [mensajes, setMensajes] = useState<string[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  // Se mantiene la lista más reciente mientras suben varias en serie.
  const actual = useRef(fotos);
  useEffect(() => {
    actual.current = fotos;
  }, [fotos]);

  async function elegir(archivos: FileList | null) {
    if (!archivos?.length) return;
    const avisos: string[] = [];
    const lista = Array.from(archivos);
    setSubiendo(true);
    alSubiendo?.(true);
    for (const a of lista) {
      if (actual.current.length >= MAX_FOTOS) { avisos.push(`Solo se admiten ${MAX_FOTOS} fotos; se omitió ${a.name}.`); continue; }
      if (!TIPOS.includes(a.type)) { avisos.push(`${a.name}: solo se admiten imágenes JPG, PNG o WebP.`); continue; }
      if (a.size > MAX_BYTES) { avisos.push(`${a.name}: pesa más de 2 MB.`); continue; }
      try {
        const { clave } = await dogsApi.subirFoto(a, idPerro);
        const nueva = [...actual.current, { clave, vista: URL.createObjectURL(a) }];
        actual.current = nueva;
        alCambiar(nueva);
      } catch (e) {
        avisos.push(`${a.name}: ${mensajeDe(e)}`);
      }
    }
    setMensajes(avisos);
    setSubiendo(false);
    alSubiendo?.(false);
    if (entrada.current) entrada.current.value = "";
  }

  const mover = (i: number, d: number) => {
    const n = [...fotos];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    alCambiar(n);
  };

  return (
    <fieldset className="campo gestor-fotos">
      <legend>Fotos ({fotos.length} de {MAX_FOTOS}) <span className="campo__req" aria-hidden="true">*</span></legend>
      <p className="campo__ayuda">De 1 a 5 fotos en JPG, PNG o WebP de hasta 2 MB. La primera es la foto principal.</p>
      {fotos.length > 0 && (
        <ul className="gestor-fotos__lista">
          {fotos.map((f, i) => (
            <li key={f.clave}>
              <img src={f.vista ?? urlFoto(f.clave) ?? ""} alt={`Foto ${i + 1}${i === 0 ? " (principal)" : ""}`} />
              {i === 0 && <span className="insignia">Principal</span>}
              <div className="gestor-fotos__botones">
                <button type="button" className="boton-icono" onClick={() => mover(i, -1)} disabled={i === 0} aria-label={`Mover la foto ${i + 1} a la izquierda`}>←</button>
                <button type="button" className="boton-icono" onClick={() => mover(i, 1)} disabled={i === fotos.length - 1} aria-label={`Mover la foto ${i + 1} a la derecha`}>→</button>
                <button type="button" className="boton-icono" onClick={() => alCambiar(fotos.filter((_, j) => j !== i))} aria-label={`Quitar la foto ${i + 1}`}>✕</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <input ref={entrada} id={id} className="solo-lectores-foco" type="file" accept={TIPOS.join(",")} multiple disabled={subiendo || fotos.length >= MAX_FOTOS} onChange={(e) => void elegir(e.target.files)} />
      <label htmlFor={id} className={`boton boton--secundario ${subiendo || fotos.length >= MAX_FOTOS ? "boton--inactivo" : ""}`}>
        {subiendo ? "Subiendo fotos…" : "Agregar fotos"}
      </label>
      {mensajes.map((m) => <p key={m} className="campo__error" role="alert">{m}</p>)}
      {error && <p className="campo__error" role="alert">{error}</p>}
    </fieldset>
  );
}
