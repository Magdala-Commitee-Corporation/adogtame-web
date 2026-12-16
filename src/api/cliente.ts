import { carga } from "./carga.ts";
import { ApiError, errorDeRespuesta } from "./errores.ts";

const TIEMPO_POR_DEFECTO_MS = 30_000; // cubre el arranque en frío de Aurora (~15 s)
const TIEMPO_SUBIDA_MS = 60_000;

export interface OpcionesPeticion {
  cuerpo?: unknown;
  /** Para subir un archivo: se envía como multipart y se ignora `cuerpo`. */
  archivo?: File;
  /** Nombre del campo multipart del archivo (por omisión `file`; la foto del refugio usa `foto`). */
  campoArchivo?: string;
  consulta?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  tiempoMs?: number;
  /** No cuenta para el indicador global (por ejemplo, la comprobación inicial de sesión). */
  silenciosa?: boolean;
  /** Un 401 no dispara el cierre de sesión ni la redirección (login, comprobación inicial). */
  sin401?: boolean;
}

type ManejadorNoAutenticado = () => void;
let manejador401: ManejadorNoAutenticado | null = null;

/** La sesión registra aquí qué hacer ante un 401 (limpiar estado y redirigir al login). */
export function alNoAutenticado(f: ManejadorNoAutenticado | null) {
  manejador401 = f;
}

function armarUrl(ruta: string, consulta?: OpcionesPeticion["consulta"]) {
  if (!consulta) return ruta;
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(consulta)) {
    if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `${ruta}?${s}` : ruta;
}

/** Combina la cancelación del llamador con el tiempo máximo. */
function conTiempo(externa: AbortSignal | undefined, ms: number) {
  const ctl = new AbortController();
  let agotado = false;
  const t = setTimeout(() => {
    agotado = true;
    ctl.abort();
  }, ms);
  const alExterna = () => ctl.abort();
  if (externa) {
    if (externa.aborted) ctl.abort();
    else externa.addEventListener("abort", alExterna, { once: true });
  }
  return {
    signal: ctl.signal,
    agotado: () => agotado,
    limpiar() {
      clearTimeout(t);
      externa?.removeEventListener("abort", alExterna);
    },
  };
}

/**
 * Único punto de salida hacia la API: `credentials: "include"` (cookie `adog_sesion`),
 * JSON, tiempo máximo, cancelación y traducción del contrato de errores a `ApiError`.
 */
export async function peticion<T = void>(metodo: string, ruta: string, op: OpcionesPeticion = {}): Promise<T> {
  const url = armarUrl(ruta, op.consulta);
  const t = conTiempo(op.signal, op.tiempoMs ?? (op.archivo ? TIEMPO_SUBIDA_MS : TIEMPO_POR_DEFECTO_MS));
  const headers: Record<string, string> = { Accept: "application/json" };
  let body: BodyInit | undefined;
  if (op.archivo) {
    const f = new FormData();
    f.append(op.campoArchivo ?? "file", op.archivo);
    body = f;
  } else if (op.cuerpo !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(op.cuerpo);
  }
  if (!op.silenciosa) carga.inicio();
  try {
    let resp: Response;
    try {
      resp = await fetch(url, { method: metodo, headers, body, credentials: "include", signal: t.signal });
    } catch (e) {
      if (t.agotado()) throw new ApiError("TIEMPO_AGOTADO", "La solicitud tardó demasiado. Inténtalo de nuevo.", 0);
      if (e instanceof DOMException && e.name === "AbortError") throw e;
      throw new ApiError("SIN_CONEXION", "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.", 0);
    }
    let datos: unknown = undefined;
    if (resp.status !== 204) {
      const texto = await resp.text().catch(() => "");
      if (texto) {
        try {
          datos = JSON.parse(texto);
        } catch {
          datos = undefined;
        }
      }
    }
    if (!resp.ok) {
      const err = errorDeRespuesta(resp.status, datos);
      if (resp.status === 401 && !op.sin401) manejador401?.();
      throw err;
    }
    return datos as T;
  } finally {
    t.limpiar();
    if (!op.silenciosa) carga.fin();
  }
}

export const http = {
  get: <T>(ruta: string, op?: OpcionesPeticion) => peticion<T>("GET", ruta, op),
  post: <T = void>(ruta: string, cuerpo?: unknown, op?: OpcionesPeticion) => peticion<T>("POST", ruta, { ...op, cuerpo }),
  put: <T = void>(ruta: string, cuerpo?: unknown, op?: OpcionesPeticion) => peticion<T>("PUT", ruta, { ...op, cuerpo }),
  delete: <T = void>(ruta: string, op?: OpcionesPeticion) => peticion<T>("DELETE", ruta, op),
};
