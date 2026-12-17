import { Huella } from "./Huella.tsx";
import { urlFoto } from "../api/servicios.ts";

export function Foto({ clave, alt, className }: { clave?: string | null; alt: string; className?: string }) {
  const url = urlFoto(clave);
  if (!url) {
    return (
      <div className={`foto foto--vacia ${className ?? ""}`} role="img" aria-label={alt}>
        <Huella />
      </div>
    );
  }
  return <img className={`foto ${className ?? ""}`} src={url} alt={alt} loading="lazy" />;
}
