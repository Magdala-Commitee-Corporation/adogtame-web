/** Solo se permite volver a rutas internas. */
export function rutaSegura(volver: string | null): string {
  return volver && volver.startsWith("/") && !volver.startsWith("//") ? volver : "/";
}
