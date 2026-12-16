import type { DetalleCampos } from "./tipos.ts";

export type CodigoError =
  | "VALIDACION"
  | "NO_AUTENTICADO"
  | "SIN_PERMISO"
  | "NO_ENCONTRADO"
  | "CONFLICTO"
  | "LIMITE_EXCEDIDO"
  | "DEPENDENCIA_NO_DISPONIBLE"
  | "ERROR_INTERNO"
  // Errores del lado del cliente
  | "SIN_CONEXION"
  | "TIEMPO_AGOTADO";

/** Error tipado del contrato `{ codigo, mensaje, detalles? }` (adog_MS.md §2.3). */
export class ApiError extends Error {
  readonly codigo: CodigoError;
  readonly mensaje: string;
  readonly estado: number;
  /** Mensajes por campo, listos para mostrarse junto a cada entrada. */
  readonly campos: DetalleCampos;

  constructor(codigo: CodigoError, mensaje: string, estado: number, campos: DetalleCampos = {}) {
    super(mensaje);
    this.name = "ApiError";
    this.codigo = codigo;
    this.mensaje = mensaje;
    this.estado = estado;
    this.campos = campos;
  }
}

export const esApiError = (e: unknown): e is ApiError => e instanceof ApiError;
export const esCancelacion = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

const MENSAJES_POR_DEFECTO: Record<number, [CodigoError, string]> = {
  400: ["VALIDACION", "Revisa los datos ingresados."],
  401: ["NO_AUTENTICADO", "Tu sesión expiró. Inicia sesión nuevamente."],
  403: ["SIN_PERMISO", "No tienes permiso para realizar esta acción."],
  404: ["NO_ENCONTRADO", "No encontramos lo que buscas."],
  409: ["CONFLICTO", "La acción no se puede realizar en este momento."],
  429: ["LIMITE_EXCEDIDO", "Hay demasiadas peticiones. Inténtalo de nuevo en unos segundos."],
  502: ["DEPENDENCIA_NO_DISPONIBLE", "Un servicio no respondió. Inténtalo de nuevo."],
  503: ["DEPENDENCIA_NO_DISPONIBLE", "El servicio no está disponible por ahora. Inténtalo de nuevo."],
  504: ["DEPENDENCIA_NO_DISPONIBLE", "El servicio tardó demasiado en responder. Inténtalo de nuevo."],
  500: ["ERROR_INTERNO", "Ocurrió un error inesperado. Inténtalo de nuevo."],
};

/** Acepta `detalles` como objeto `{campo: mensaje}`, lista `[{campo, mensaje}]` o `{campos: ...}`. */
export function normalizarDetalles(detalles: unknown): DetalleCampos {
  const salida: DetalleCampos = {};
  if (!detalles || typeof detalles !== "object") return salida;
  if (Array.isArray(detalles)) {
    for (const d of detalles) {
      if (d && typeof d === "object") {
        const campo = (d as Record<string, unknown>).campo ?? (d as Record<string, unknown>).path;
        const mensaje = (d as Record<string, unknown>).mensaje ?? (d as Record<string, unknown>).message;
        if (typeof campo === "string" && typeof mensaje === "string") salida[campo] = mensaje;
      }
    }
    return salida;
  }
  const obj = detalles as Record<string, unknown>;
  if (obj.campos && typeof obj.campos === "object") return normalizarDetalles(obj.campos);
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "string") salida[k] = v;
    else if (Array.isArray(v) && typeof v[0] === "string") salida[k] = v[0];
  }
  return salida;
}

export function errorDeRespuesta(estado: number, cuerpo: unknown): ApiError {
  const [codigoBase, mensajeBase] = MENSAJES_POR_DEFECTO[estado] ?? ["ERROR_INTERNO", MENSAJES_POR_DEFECTO[500][1]];
  const c = (cuerpo && typeof cuerpo === "object" ? cuerpo : {}) as Record<string, unknown>;
  const codigo = (typeof c.codigo === "string" ? c.codigo : codigoBase) as CodigoError;
  const mensaje = typeof c.mensaje === "string" && c.mensaje ? c.mensaje : mensajeBase;
  return new ApiError(codigo, mensaje, estado, normalizarDetalles(c.detalles));
}
