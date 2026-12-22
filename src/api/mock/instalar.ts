import { responder } from "./servidor.ts";

const LATENCIA_MS = 250;

const leerArchivo = (f: File) =>
  new Promise<string>((ok, mal) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => mal(r.error);
    r.readAsDataURL(f);
  });

/**
 * Reemplaza `window.fetch` para las rutas `/api/*`: el cliente real se usa tal cual
 * (cookies, tiempos, errores) pero las respuestas salen de `servidor.ts`.
 */
export function instalarMock() {
  const original = window.fetch.bind(window);
  window.fetch = async (entrada: RequestInfo | URL, init?: RequestInit) => {
    const texto = typeof entrada === "string" ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    const url = new URL(texto, window.location.origin);
    if (!url.pathname.startsWith("/api/")) return original(entrada, init);

    await new Promise<void>((ok, mal) => {
      const t = window.setTimeout(ok, LATENCIA_MS);
      init?.signal?.addEventListener("abort", () => {
        window.clearTimeout(t);
        mal(new DOMException("Cancelada", "AbortError"));
      });
    });

    let cuerpo: Record<string, unknown> = {};
    let archivo: string | undefined;
    if (init?.body instanceof FormData) {
      const f = init.body.get("file") ?? init.body.get("foto");
      if (f instanceof File) archivo = await leerArchivo(f);
    } else if (typeof init?.body === "string") {
      cuerpo = JSON.parse(init.body) as Record<string, unknown>;
    }
    const r = responder((init?.method ?? "GET").toUpperCase(), url, cuerpo, archivo);
    return new Response(r.cuerpo === undefined ? null : JSON.stringify(r.cuerpo), {
      status: r.estado,
      headers: { "Content-Type": "application/json" },
    });
  };
  console.info("Adogtame: API simulada activa (VITE_API_MOCK=true)");
}
