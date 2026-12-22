/**
 * Pruebas de extremo a extremo de la web en un navegador real (Puppeteer) contra el ambiente dev.
 * Ver el README: `AWS_PROFILE=bier-personal npx tsx e2e/run.ts [A B C D E F G]`.
 *
 * Los enlaces de correo (confirmar, definir contraseña, restablecer) salen de CloudWatch: en dev la
 * función Events de Auth los escribe en el registro porque SES está en sandbox.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CloudWatchLogsClient, DescribeLogGroupsCommand, FilterLogEventsCommand } from "@aws-sdk/client-cloudwatch-logs";
import puppeteer, { type Browser, type BrowserContext, type ElementHandle, type Page } from "puppeteer-core";

process.env.AWS_PROFILE ??= "bier-personal";
process.env.AWS_REGION ??= "us-east-1";

const BASE = process.env.E2E_BASE ?? "https://dev.adogtame.vieerr.xyz";
const CREDENCIALES = process.env.E2E_ADMIN_FILE ?? "/home/vier/dev/adogtame/.secrets/dev-admin.txt";
const CHROME = process.env.CHROME_PATH ?? "/usr/bin/google-chrome";
const SALIDA = join(dirname(fileURLToPath(import.meta.url)), "out");
const MARCA = Date.now().toString(36);
const CLAVE = "Clave-Segura-1";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
mkdirSync(SALIDA, { recursive: true });
const archivosFoto = [1, 2, 3].map((n) => {
  const ruta = join(SALIDA, `foto-${n}.png`);
  writeFileSync(ruta, PNG);
  return ruta;
});

class Fallo extends Error {}
const afirmar = (cond: unknown, msg: string): asserts cond => {
  if (!cond) throw new Fallo(msg);
};

// ---------- Enlaces de correo (CloudWatch) ----------

const logs = new CloudWatchLogsClient({});
let grupos: string[] | undefined;
async function gruposDeCorreo() {
  if (grupos) return grupos;
  const r = await logs.send(new DescribeLogGroupsCommand({ logGroupNamePrefix: "/aws/lambda/adogtame-auth-dev-EventsFunction" }));
  grupos = (r.logGroups ?? []).map((g) => g.logGroupName!);
  afirmar(grupos.length, "no se encontró el grupo de registros de la función Events de Auth");
  return grupos;
}

/** Token del último enlace de la plantilla registrado desde `desde`. */
async function tokenDeCorreo(plantilla: string, desde: number): Promise<string> {
  const limite = Date.now() + 90_000;
  for (;;) {
    for (const grupo of await gruposDeCorreo()) {
      const r = await logs.send(new FilterLogEventsCommand({ logGroupName: grupo, startTime: desde - 2000, filterPattern: '"enlace de correo (solo dev)"' }));
      const lineas = (r.events ?? []).map((e) => {
        try {
          const m = e.message ?? "";
          return JSON.parse(m.slice(m.indexOf("{")));
        } catch {
          return undefined;
        }
      });
      const ultimo = lineas.filter((l) => l?.plantilla === plantilla && l.enlace).at(-1);
      if (ultimo) return new URL(ultimo.enlace).searchParams.get("token")!;
    }
    if (Date.now() > limite) throw new Fallo(`no llegó el enlace de correo ${plantilla}`);
    await espera(2500);
  }
}

// ---------- Navegador ----------

interface Actor {
  nombre: string;
  ctx: BrowserContext;
  page: Page;
  consola: string[];
  http5xx: string[];
}

let navegador: Browser;
const actores: Actor[] = [];

async function nuevoActor(nombre: string, ancho = 1280): Promise<Actor> {
  const ctx = await navegador.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width: ancho, height: 900 });
  page.setDefaultTimeout(45_000);
  // tsx (esbuild) envuelve las funciones con __name; las funciones que se evalúan en la página lo necesitan definido.
  await page.evaluateOnNewDocument("window.__name = (f) => f;");
  const actor: Actor = { nombre, ctx, page, consola: [], http5xx: [] };
  page.on("console", (m) => {
    if (m.type() !== "error") return;
    const t = m.text();
    // Los 4xx esperados (401 del visitante, 409 de reglas de negocio) aparecen como errores de recurso.
    if (/Failed to load resource: the server responded with a status of (400|401|403|404|409)\b/.test(t)) return;
    actor.consola.push(`${page.url().replace(BASE, "")}: ${t}`);
  });
  page.on("pageerror", (e) => actor.consola.push(`${page.url().replace(BASE, "")}: pageerror ${String(e)}`));
  page.on("response", (r) => {
    if (r.status() >= 500) actor.http5xx.push(`${r.status()} ${r.request().method()} ${r.url().replace(BASE, "")}`);
  });
  actores.push(actor);
  return actor;
}

const pagina = (a: Actor) => a.page;
const ir = async (a: Actor, ruta: string) => {
  await a.page.goto(`${BASE}${ruta}`, { waitUntil: "networkidle2" });
};
/** Espera a que la ruta actual sea `ruta` (sin consulta). */
async function esperarRuta(p: Page, ruta: string, ms = 30_000) {
  try {
    await p.waitForFunction((r) => location.pathname === r, { timeout: ms }, ruta);
  } catch {
    throw new Fallo(`se esperaba la ruta ${ruta} y está en ${p.url().replace(BASE, "")}`);
  }
}
const textoPagina = (p: Page) => p.evaluate(() => document.body.innerText);

async function esperarTexto(p: Page, texto: string, ms = 45_000) {
  try {
    await p.waitForFunction((t) => document.body.innerText.includes(t), { timeout: ms }, texto);
  } catch {
    const actual = (await textoPagina(p)).replace(/\s+/g, " ").slice(0, 300);
    throw new Fallo(`no apareció «${texto}» en ${p.url().replace(BASE, "")}. Texto: ${actual}`);
  }
}
async function esperarSinTexto(p: Page, texto: string, ms = 20_000) {
  await p.waitForFunction((t) => !document.body.innerText.includes(t), { timeout: ms }, texto);
}

/** Recarga hasta que aparezca el texto (para efectos que llegan por eventos asíncronos). */
async function recargarHasta(a: Actor, texto: string, ms = 120_000) {
  const limite = Date.now() + ms;
  for (;;) {
    if ((await textoPagina(a.page)).includes(texto)) return;
    if (Date.now() > limite) throw new Fallo(`tras ${ms / 1000} s no apareció «${texto}» en ${a.page.url().replace(BASE, "")}`);
    await espera(4000);
    await a.page.reload({ waitUntil: "networkidle2" });
    // No recargar de nuevo hasta que termine de comprobarse la sesión y de cargar los datos.
    await a.page
      .waitForFunction(() => !/Comprobando tu sesión|Cargando…/.test(document.body.innerText), { timeout: 40_000 })
      .catch(() => undefined);
  }
}

/** Reintenta hasta que `fn` no falle: la página puede seguir cargando datos (arranque en frío de Aurora). */
async function reintentar<T>(fn: () => Promise<T>, ms = 45_000): Promise<T> {
  const limite = Date.now() + ms;
  for (;;) {
    try {
      return await fn();
    } catch (e) {
      if (!(e instanceof Fallo) || Date.now() > limite) throw e;
      await espera(500);
    }
  }
}

/** Campo asociado a una etiqueta (coincidencia exacta y, si no, por prefijo). */
async function campo(p: Page, etiqueta: string): Promise<ElementHandle<Element>> {
  return reintentar(() => campoUnaVez(p, etiqueta));
}
async function campoUnaVez(p: Page, etiqueta: string): Promise<ElementHandle<Element>> {
  const h = await p.evaluateHandle((et) => {
    const n = (s: string) => s.replace(/\s+/g, " ").replace(/\s*\*$/, "").trim();
    const labels = Array.from(document.querySelectorAll("main label"));
    const l = labels.find((x) => n(x.textContent ?? "") === et) ?? labels.find((x) => n(x.textContent ?? "").startsWith(et));
    return (l as HTMLLabelElement | undefined)?.control ?? null;
  }, etiqueta);
  const el = h.asElement();
  if (!el) throw new Fallo(`no hay un campo «${etiqueta}» en ${p.url().replace(BASE, "")}`);
  return el;
}

async function llenar(p: Page, etiqueta: string, valor: string) {
  const el = await campo(p, etiqueta);
  await el.evaluate((e, v) => {
    const proto = e instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(e, v);
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
  }, valor);
}

/** Elige una opción de un select por su texto (o la primera con valor si `texto` falta). */
async function elegir(p: Page, etiqueta: string, texto?: string) {
  const el = await campo(p, etiqueta);
  const ok = await el.evaluate((s, t) => {
    const sel = s as HTMLSelectElement;
    const o = Array.from(sel.options).find((x) => (t ? x.textContent?.trim() === t : x.value !== ""));
    if (!o) return false;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value")!.set!.call(sel, o.value);
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, texto);
  afirmar(ok, `no hay la opción «${texto ?? "primera"}» en «${etiqueta}»`);
}

/** Clic en el primer elemento visible cuyo texto coincide (exacto y, si no, contiene). */
async function clic(p: Page, texto: string, selector = "button, a, summary, label") {
  return reintentar(() => clicUnaVez(p, texto, selector));
}
async function clicUnaVez(p: Page, texto: string, selector: string) {
  const h = await p.evaluateHandle(
    (t, sel) => {
      const n = (s: string) => s.replace(/\s+/g, " ").trim();
      const visibles = Array.from(document.querySelectorAll(sel)).filter((e) => {
        const r = (e as HTMLElement).getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !(e as HTMLButtonElement).disabled;
      });
      return visibles.find((e) => n(e.textContent ?? "") === t) ?? visibles.find((e) => n(e.textContent ?? "").includes(t)) ?? null;
    },
    texto,
    selector,
  );
  const el = h.asElement();
  if (!el) throw new Fallo(`no hay un elemento «${texto}» (${selector}) en ${p.url().replace(BASE, "")}`);
  await el.evaluate((e) => (e as HTMLElement).scrollIntoView({ block: "center" }));
  await el.click();
}

const enviarFormulario = (p: Page, texto: string) => clic(p, texto, "main form button");
const confirmarDialogo = (p: Page, texto: string) => clic(p, texto, "dialog[open] button");

async function subirArchivos(p: Page, selector: string, rutas: string[]) {
  const el = await p.waitForSelector(selector);
  await (el as ElementHandle<HTMLInputElement>).uploadFile(...rutas);
}

async function fotoCargada(p: Page, selector: string) {
  await p.waitForFunction(
    (sel) => {
      const i = document.querySelector(sel) as HTMLImageElement | null;
      return !!i && i.complete && i.naturalWidth > 0;
    },
    { timeout: 20_000 },
    selector,
  );
}

async function captura(a: Actor, nombre: string) {
  await a.page.screenshot({ path: join(SALIDA, `${a.nombre}-${nombre}.png`), fullPage: true }).catch(() => undefined);
}

// ---------- Usuarios ----------

interface Cuenta {
  correo: string;
  nombre: string;
  telefono: string;
}
const telefono = () => `09${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;
const cuenta = (letra: string): Cuenta => ({ correo: `e2e-web-${letra}-${MARCA}@example.com`, nombre: `Web ${letra.toUpperCase()} ${MARCA}`, telefono: telefono() });

async function registrar(a: Actor, c: Cuenta) {
  await ir(a, "/registro");
  await llenar(a.page, "Nombre completo", c.nombre);
  await llenar(a.page, "Correo electrónico", c.correo);
  await llenar(a.page, "Teléfono", c.telefono);
  await llenar(a.page, "Fecha de nacimiento", "1995-05-10");
  await llenar(a.page, "Contraseña", CLAVE);
  await llenar(a.page, "Repite la contraseña", CLAVE);
  await enviarFormulario(a.page, "Crear cuenta");
  await esperarTexto(a.page, "Revisa tu correo");
}

async function confirmarCorreo(a: Actor, desde: number) {
  const token = await tokenDeCorreo("confirmarCorreo", desde);
  await ir(a, `/confirmar-correo?token=${encodeURIComponent(token)}`);
  await esperarTexto(a.page, "Tu correo quedó confirmado");
}

async function iniciarSesion(a: Actor, correo: string, contrasena = CLAVE) {
  await ir(a, "/iniciar-sesion");
  await llenar(a.page, "Correo electrónico", correo);
  await llenar(a.page, "Contraseña", contrasena);
  await enviarFormulario(a.page, "Iniciar sesión");
  await a.page.waitForFunction(() => !location.pathname.includes("iniciar-sesion"), { timeout: 45_000 });
}

async function registrarYEntrar(a: Actor, c: Cuenta) {
  const desde = Date.now();
  await registrar(a, c);
  await confirmarCorreo(a, desde);
  await iniciarSesion(a, c.correo);
}

// ---------- Escenarios ----------

interface Estado {
  admin?: Actor;
  A?: Actor;
  B?: Actor;
  cuentaA: Cuenta;
  cuentaB: Cuenta;
  cuentaR: Cuenta;
  perro?: { id: string; nombre: string };
}
const E: Estado = { cuentaA: cuenta("a"), cuentaB: cuenta("b"), cuentaR: cuenta("r") };

function leerAdmin() {
  const t = readFileSync(CREDENCIALES, "utf8");
  const g = (k: string) => t.match(new RegExp(`^${k}:\\s*(.+)$`, "m"))?.[1]?.trim() ?? "";
  return { correo: g("correo"), contrasena: g("contrasena") };
}

async function adminActor() {
  if (E.admin) return E.admin;
  const a = await nuevoActor("admin");
  const c = leerAdmin();
  await iniciarSesion(a, c.correo, c.contrasena);
  E.admin = a;
  return a;
}

type Escenario = { id: string; titulo: string; fn: () => Promise<void> };
const escenarios: Escenario[] = [
  {
    id: "A",
    titulo: "Registro, correo no confirmado, confirmación, inicio de sesión, perfil con foto, test y recomendaciones",
    async fn() {
      const a = (E.A = await nuevoActor("usuarioA"));
      const desde = Date.now();
      await registrar(a, E.cuentaA);
      // El correo duplicado se muestra junto al campo (409 CORREO_EN_USO).
      await ir(a, "/registro");
      await llenar(a.page, "Nombre completo", "Duplicado");
      await llenar(a.page, "Correo electrónico", E.cuentaA.correo);
      await llenar(a.page, "Teléfono", telefono());
      await llenar(a.page, "Fecha de nacimiento", "1995-05-10");
      await llenar(a.page, "Contraseña", CLAVE);
      await llenar(a.page, "Repite la contraseña", CLAVE);
      await enviarFormulario(a.page, "Crear cuenta");
      await esperarTexto(a.page, "El correo ya está registrado");
      // Contraseña incorrecta: mensaje genérico (no revela si el correo existe).
      await ir(a, "/iniciar-sesion");
      await llenar(a.page, "Correo electrónico", E.cuentaA.correo);
      await llenar(a.page, "Contraseña", "Incorrecta-9");
      await enviarFormulario(a.page, "Iniciar sesión");
      await esperarTexto(a.page, "Usuario o contraseña incorrectos");
      // Sin confirmar: error con opción de reenviar.
      await ir(a, "/iniciar-sesion");
      await llenar(a.page, "Correo electrónico", E.cuentaA.correo);
      await llenar(a.page, "Contraseña", CLAVE);
      await enviarFormulario(a.page, "Iniciar sesión");
      await esperarTexto(a.page, "Debes confirmar tu correo");
      const desdeReenvio = Date.now();
      await clic(a.page, "Reenviar correo de confirmación");
      await esperarTexto(a.page, "Te enviamos un nuevo enlace de confirmación");
      void desde;
      await confirmarCorreo(a, desdeReenvio);
      await iniciarSesion(a, E.cuentaA.correo);
      await esperarTexto(a.page, E.cuentaA.nombre);

      // Perfil: editar datos y subir foto.
      await ir(a, "/cuenta");
      await llenar(a.page, "Nombre completo", `${E.cuentaA.nombre} Editado`);
      await llenar(a.page, "Descripción", "Amo a los perros y vivo con mi familia.");
      await enviarFormulario(a.page, "Guardar cambios");
      await esperarTexto(a.page, "Guardamos los cambios de tu perfil");
      await subirArchivos(a.page, "main input[type=file]", [archivosFoto[0]]);
      await esperarTexto(a.page, "Actualizamos tu foto de perfil");
      await a.page.reload({ waitUntil: "networkidle2" });
      await fotoCargada(a.page, ".selector-foto__vista");
      const src = await a.page.$eval(".selector-foto__vista", (i) => (i as HTMLImageElement).src);
      afirmar(src.includes("/fotos/perfiles/"), `la foto de perfil no apunta a /fotos/perfiles/: ${src}`);
      await captura(a, "perfil");

      // Test de 7 preguntas y recomendaciones.
      await ir(a, "/test");
      await clic(a.page, "Entendido, empezar");
      await clic(a.page, "Moderado", ".opcion label");
      await clic(a.page, "Normal", ".opcion label");
      await clic(a.page, "Casa con patio", ".opcion label");
      await clic(a.page, "Entre 4 y 8", ".opcion label");
      await clic(a.page, "Siguiente");
      await clic(a.page, "Sí", ".opcion label");
      await clic(a.page, "He tenido alguno", ".opcion label");
      await llenar(a.page, "7 Cuéntanos en una frase qué buscas en un compañero (opcional)", "Un perro tranquilo para pasear.");
      await clic(a.page, "Ver mis perros");
      await esperarRuta(a.page, "/recomendaciones");
      await a.page.waitForFunction(() => /Por qué encaja|Sin coincidencias/.test(document.body.innerText), { timeout: 60_000 });
      const t = await textoPagina(a.page);
      afirmar(!/Algo salió mal/.test(t), "las recomendaciones respondieron con error");
      if (t.includes("Por qué encaja")) {
        const tarjetas = await a.page.$$eval(".tarjeta-perro", (l) => l.length);
        afirmar(tarjetas >= 1 && tarjetas <= 6, `recomendaciones fuera de rango: ${tarjetas}`);
      }
      await captura(a, "recomendaciones");

      // Cambio de correo: enlace al correo nuevo; mientras no se abre sigue el actual.
      const nuevoCorreo = `e2e-web-a2-${MARCA}@example.com`;
      const desdeCambio = Date.now();
      await ir(a, "/cuenta/correo");
      await llenar(a.page, "Correo nuevo", nuevoCorreo);
      await llenar(a.page, "Contraseña actual", CLAVE);
      await enviarFormulario(a.page, "Enviar enlace de confirmación");
      await esperarTexto(a.page, "Enviamos un enlace de confirmación");
      const tokenCorreo = await tokenDeCorreo("confirmarCambioCorreo", desdeCambio);
      await ir(a, `/confirmar-cambio-correo?token=${encodeURIComponent(tokenCorreo)}`);
      await esperarTexto(a.page, "Tu correo se actualizó correctamente");
      await ir(a, "/cuenta");
      await a.page.waitForFunction((c) => Array.from(document.querySelectorAll("main input")).some((i) => (i as HTMLInputElement).value === c), { timeout: 30_000 }, nuevoCorreo);
    },
  },
  {
    id: "B",
    titulo: "Publicar un perro con 2 fotos, listado con filtros y detalle",
    async fn() {
      const a = E.A;
      afirmar(a, "requiere el escenario A");
      await ir(a, "/perros/nuevo");
      const nombre = `Rex${MARCA}`;
      await llenar(a.page, "Nombre", nombre);
      await elegir(a.page, "Raza");
      await elegir(a.page, "Color");
      await llenar(a.page, "Fecha de nacimiento", "2022-03-10");
      await elegir(a.page, "Tamaño", "Mediano");
      await llenar(a.page, "Peso (kg)", "12.5");
      await elegir(a.page, "Pelaje", "Corto");
      await elegir(a.page, "Género", "Macho");
      await llenar(a.page, "Ubicación", "Quito, La Carolina");
      await llenar(a.page, "Descripción", "Un perro de pruebas muy amistoso.");
      await subirArchivos(a.page, ".gestor-fotos input[type=file]", [archivosFoto[0], archivosFoto[1]]);
      await a.page.waitForFunction(() => document.querySelectorAll(".gestor-fotos__lista li").length === 2, { timeout: 60_000 });
      await enviarFormulario(a.page, "Publicar perro");
      await a.page.waitForFunction(() => /\/perros\/[0-9a-f-]{36}$/.test(location.pathname), { timeout: 60_000 });
      const id = new URL(a.page.url()).pathname.split("/").pop()!;
      E.perro = { id, nombre };
      await esperarTexto(a.page, nombre);
      await fotoCargada(a.page, ".galeria__principal img");
      const miniaturas = await a.page.$$eval(".galeria__miniaturas li", (l) => l.length);
      afirmar(miniaturas === 2, `la ficha debe mostrar 2 fotos, muestra ${miniaturas}`);
      await captura(a, "ficha-perro");

      // Listado público (visitante) con filtros.
      const v = await nuevoActor("visitante");
      await ir(v, "/");
      await clic(v.page, "Filtrar perros");
      await llenar(v.page, "Nombre", nombre);
      await elegir(v.page, "Tamaño", "Mediano");
      await elegir(v.page, "Género", "Macho");
      await enviarFormulario(v.page, "Buscar").catch(() => clic(v.page, "Buscar", ".filtros__acciones button"));
      await esperarTexto(v.page, "1 perro disponible");
      await esperarTexto(v.page, nombre);
      await fotoCargada(v.page, ".tarjeta-perro img");
      await elegir(v.page, "Tamaño", "Grande");
      await clic(v.page, "Buscar", ".filtros__acciones button");
      await esperarTexto(v.page, "No encontramos perros con esos filtros");
      await clic(v.page, "Limpiar filtros", ".filtros__acciones button");
      // Detalle desde la tarjeta.
      await ir(v, `/?q=${encodeURIComponent(nombre)}`);
      await clic(v.page, nombre, ".tarjeta-perro h3 a");
      await esperarTexto(v.page, "Publicado por");
      await esperarTexto(v.page, "Inicia sesión para ver los datos de contacto");
      await captura(v, "ficha-visitante");
    },
  },
  {
    id: "C",
    titulo: "Segundo usuario solicita la adopción, el publicador acepta, el perro queda adoptado; favoritos",
    async fn() {
      const a = E.A;
      const perro = E.perro;
      afirmar(a && perro, "requiere A y B");
      const b = (E.B = await nuevoActor("usuarioB"));
      await registrarYEntrar(b, E.cuentaB);
      await ir(b, `/perros/${perro.id}`);
      // Favoritos
      await clic(b.page, "♡ Guardar en favoritos");
      await esperarTexto(b.page, "Quitar de favoritos");
      await ir(b, "/favoritos");
      await esperarTexto(b.page, perro.nombre);
      await ir(b, `/perros/${perro.id}`);
      await clic(b.page, "♥ Quitar de favoritos");
      await esperarTexto(b.page, "Guardar en favoritos");
      await ir(b, "/favoritos");
      await esperarTexto(b.page, "Aún no tienes favoritos");
      // Solicitud
      await ir(b, `/perros/${perro.id}`);
      await clic(b.page, "Solicitar adopción");
      await confirmarDialogo(b.page, "Sí, solicitar adopción");
      await esperarTexto(b.page, "Mis solicitudes");
      await esperarTexto(b.page, "Pendiente");
      // El publicador la ve y la acepta.
      await ir(a, "/solicitudes-recibidas");
      await esperarTexto(a.page, E.cuentaB.nombre);
      await esperarTexto(a.page, E.cuentaB.telefono);
      await clic(a.page, "Aceptar", "main li button");
      await confirmarDialogo(a.page, "Aceptar solicitud");
      await esperarTexto(a.page, "Aceptada");
      // El perro queda adoptado (evento asíncrono hacia Dogs).
      await ir(b, `/perros/${perro.id}`);
      await recargarHasta(b, "Adoptado");
      await esperarTexto(b.page, "Este perro ya fue adoptado");
      await ir(b, "/mis-solicitudes");
      await esperarTexto(b.page, "Aceptada");
      await ir(a, "/mis-perros");
      await esperarTexto(a.page, "Adoptado");
      // Ya no aparece en el listado público disponible.
      const v = actores.find((x) => x.nombre === "visitante")!;
      await ir(v, `/?q=${encodeURIComponent(perro.nombre)}`);
      await esperarTexto(v.page, "No encontramos perros");
    },
  },
  {
    id: "D",
    titulo: "Verificación de rescatista: solicitud, aprobación del administrador y cambio de rol",
    async fn() {
      const r = await nuevoActor("rescatista");
      await registrarYEntrar(r, E.cuentaR);
      await ir(r, "/verificacion");
      await clic(r.page, "Solicitar verificación", "main button");
      await confirmarDialogo(r.page, "Enviar solicitud");
      await esperarTexto(r.page, "está pendiente");
      await r.page.reload({ waitUntil: "networkidle2" });
      await esperarTexto(r.page, "está pendiente");
      const admin = await adminActor();
      await ir(admin, "/admin/verificaciones");
      await esperarTexto(admin.page, E.cuentaR.nombre);
      await captura(admin, "verificaciones");
      const ok = await admin.page.evaluate((nombre) => {
        const li = Array.from(document.querySelectorAll("li.solicitud")).find((x) => x.textContent?.includes(nombre));
        const b = Array.from(li?.querySelectorAll("button") ?? []).find((x) => x.textContent?.trim() === "Aprobar");
        b?.click();
        return !!b;
      }, E.cuentaR.nombre);
      afirmar(ok, "no se encontró el botón Aprobar de la solicitud");
      await confirmarDialogo(admin.page, "Aprobar");
      await esperarTexto(admin.page, "Aprobaste la solicitud");
      // El rol cambia sin volver a iniciar sesión.
      await ir(r, "/cuenta");
      const t0 = Date.now();
      await recargarHasta(r, "Rescatista verificado", 240_000);
      console.log(`  (rol actualizado tras ${Math.round((Date.now() - t0) / 1000)} s)`);
      await ir(r, "/rescatistas");
      await esperarTexto(r.page, E.cuentaR.nombre);
    },
  },
  {
    id: "E",
    titulo: "Registro de refugio con foto, aprobación, definir contraseña e inicio de sesión del refugio",
    async fn() {
      const v = await nuevoActor("refugio");
      const c = cuenta("s");
      const nombreInst = `Refugio Web ${MARCA}`;
      await ir(v, "/registro-refugio");
      await llenar(v.page, "Nombre de la institución", nombreInst);
      await llenar(v.page, "Correo electrónico", c.correo);
      await llenar(v.page, "Teléfono", c.telefono);
      await llenar(v.page, "Dirección", "Av. Principal 123, Quito");
      await llenar(v.page, "Descripción", "Refugio de pruebas automatizadas.");
      await subirArchivos(v.page, "main input[type=file]", [archivosFoto[2]]);
      await fotoCargada(v.page, ".selector-foto__vista");
      await enviarFormulario(v.page, "Enviar solicitud");
      await esperarTexto(v.page, "Solicitud enviada");
      const admin = await adminActor();
      await ir(admin, "/admin/verificaciones");
      await esperarTexto(admin.page, nombreInst);
      await fotoCargada(admin.page, "li.solicitud img");
      const desde = Date.now();
      const ok = await admin.page.evaluate((nombre) => {
        const li = Array.from(document.querySelectorAll("li.solicitud")).find((x) => x.textContent?.includes(nombre));
        const b = Array.from(li?.querySelectorAll("button") ?? []).find((x) => x.textContent?.trim() === "Aprobar");
        b?.click();
        return !!b;
      }, nombreInst);
      afirmar(ok, "no se encontró el botón Aprobar del refugio");
      await confirmarDialogo(admin.page, "Aprobar");
      await esperarTexto(admin.page, "Aprobaste la solicitud");
      const token = await tokenDeCorreo("definirContrasena", desde);
      await ir(v, `/definir-contrasena?token=${encodeURIComponent(token)}`);
      await llenar(v.page, "Nueva contraseña", CLAVE);
      await llenar(v.page, "Repite la contraseña", CLAVE);
      await enviarFormulario(v.page, "Guardar contraseña");
      await esperarTexto(v.page, "quedó definida");
      await iniciarSesion(v, c.correo);
      await ir(v, "/cuenta");
      await esperarTexto(v.page, "Refugio verificado");
      await fotoCargada(v.page, ".selector-foto__vista");
      await llenar(v.page, "Dirección", "Av. Nueva 456, Quito");
      await llenar(v.page, "Página web", "https://refugio-web.example.org");
      await enviarFormulario(v.page, "Guardar cambios");
      await esperarTexto(v.page, "Guardamos los cambios de tu perfil");
      await ir(v, "/refugios");
      await esperarTexto(v.page, nombreInst);
      await captura(v, "refugio");
    },
  },
  {
    id: "F",
    titulo: "Administración: catálogos y usuarios",
    async fn() {
      const admin = await adminActor();
      const raza = `RazaWeb${MARCA}`;
      await ir(admin, "/admin/catalogos");
      await llenar(admin.page, "Nueva raza", raza);
      await clic(admin.page, "Agregar", "main section:nth-of-type(1) form button");
      await esperarTexto(admin.page, raza);
      await llenar(admin.page, "Nueva raza", raza.toLowerCase());
      await clic(admin.page, "Agregar", "main section:nth-of-type(1) form button");
      await esperarTexto(admin.page, "El valor ya existe");
      const fila = (txt: string, boton: string) =>
        admin.page.evaluate(
          (t, b) => {
            const li = Array.from(document.querySelectorAll(".lista-catalogo li")).find((x) => x.textContent?.includes(t));
            const el = Array.from(li?.querySelectorAll("button") ?? []).find((x) => x.textContent?.trim() === b);
            el?.click();
            return !!el;
          },
          txt,
          boton,
        );
      afirmar(await fila(raza, "Desactivar"), "no se encontró Desactivar");
      await esperarTexto(admin.page, "Inactivo");
      afirmar(await fila(raza, "Eliminar"), "no se encontró Eliminar");
      await confirmarDialogo(admin.page, "Eliminar");
      await esperarSinTexto(admin.page, raza);

      // Usuarios: buscar, crear, eliminar y restaurar.
      await ir(admin, "/admin/usuarios");
      await llenar(admin.page, "Buscar por nombre o correo", E.cuentaB.correo);
      await clic(admin.page, "Buscar", "main form button");
      await esperarTexto(admin.page, E.cuentaB.nombre);
      const accion = (nombre: string, boton: string) =>
        admin.page.evaluate(
          (t, b) => {
            const tr = Array.from(document.querySelectorAll("tbody tr")).find((x) => x.textContent?.includes(t));
            const el = Array.from(tr?.querySelectorAll("button") ?? []).find((x) => x.textContent?.trim() === b);
            el?.click();
            return !!el;
          },
          nombre,
          boton,
        );
      afirmar(await accion(E.cuentaB.nombre, "Eliminar"), "no se encontró Eliminar usuario");
      await confirmarDialogo(admin.page, "Eliminar usuario");
      await esperarTexto(admin.page, "Eliminamos la cuenta");
      await esperarTexto(admin.page, "Eliminado");
      afirmar(await accion(E.cuentaB.nombre, "Restaurar"), "no se encontró Restaurar");
      await confirmarDialogo(admin.page, "Restaurar");
      await esperarTexto(admin.page, "Restauramos la cuenta");
      const nuevo = cuenta("n");
      const desde = Date.now();
      await clic(admin.page, "Crear usuario", "main button");
      await elegir(admin.page, "Tipo de cuenta", "Persona");
      await llenar(admin.page, "Correo electrónico", nuevo.correo);
      await llenar(admin.page, "Nombre completo", nuevo.nombre);
      await llenar(admin.page, "Fecha de nacimiento", "1990-01-01");
      await llenar(admin.page, "Teléfono", nuevo.telefono);
      await enviarFormulario(admin.page, "Crear usuario");
      await esperarTexto(admin.page, "Creamos la cuenta");
      // La persona creada define su contraseña con el enlace y entra.
      const token = await tokenDeCorreo("definirContrasena", desde);
      const n = await nuevoActor("creado");
      await ir(n, `/definir-contrasena?token=${encodeURIComponent(token)}`);
      await llenar(n.page, "Nueva contraseña", CLAVE);
      await llenar(n.page, "Repite la contraseña", CLAVE);
      await enviarFormulario(n.page, "Guardar contraseña");
      await esperarTexto(n.page, "quedó definida");
      await iniciarSesion(n, nuevo.correo);
      // El administrador edita al usuario creado.
      await ir(admin, "/admin/usuarios");
      await llenar(admin.page, "Buscar por nombre o correo", nuevo.correo);
      await clic(admin.page, "Buscar", "main form button");
      await esperarTexto(admin.page, nuevo.nombre);
      afirmar(await accion(nuevo.nombre, "Editar"), "no se encontró Editar usuario");
      await llenar(admin.page, "Nombre completo", `${nuevo.nombre} Editado`);
      await enviarFormulario(admin.page, "Guardar cambios");
      await esperarTexto(admin.page, "Guardamos los cambios del usuario");
      // La persona elimina su cuenta y ya no puede entrar.
      await ir(n, "/cuenta");
      await clic(n.page, "Eliminar mi cuenta", "main button");
      await confirmarDialogo(n.page, "Sí, eliminar mi cuenta");
      await esperarRuta(n.page, "/");
      await ir(n, "/iniciar-sesion");
      await llenar(n.page, "Correo electrónico", nuevo.correo);
      await llenar(n.page, "Contraseña", CLAVE);
      await enviarFormulario(n.page, "Iniciar sesión");
      await esperarTexto(n.page, "Usuario o contraseña incorrectos");

      // Perros: el administrador ve todos y puede eliminar.
      await ir(admin, "/admin/perros");
      await llenar(admin.page, "Buscar por nombre", E.perro?.nombre ?? "Rex");
      await clic(admin.page, "Buscar", "main form button");
      await esperarTexto(admin.page, E.perro?.nombre ?? "Rex");
      await captura(admin, "admin-perros");
    },
  },
  {
    id: "G",
    titulo: "Contraseña olvidada, cambio de contraseña y cierre de sesión en todos los dispositivos",
    async fn() {
      const b = E.B;
      afirmar(b, "requiere el escenario C");
      // Recuperar contraseña (visitante en otro contexto).
      const v = await nuevoActor("recupera");
      const desde = Date.now();
      await ir(v, "/recuperar-contrasena");
      await llenar(v.page, "Correo electrónico", E.cuentaB.correo);
      await enviarFormulario(v.page, "Enviar enlace");
      await esperarTexto(v.page, "Si el correo está registrado");
      const token = await tokenDeCorreo("restablecerContrasena", desde);
      const nueva = "Otra-Clave-2";
      await ir(v, `/restablecer-contrasena?token=${encodeURIComponent(token)}`);
      await llenar(v.page, "Nueva contraseña", nueva);
      await llenar(v.page, "Repite la contraseña", nueva);
      await enviarFormulario(v.page, "Guardar contraseña");
      await esperarTexto(v.page, "Tu contraseña se actualizó");
      // La sesión previa de B se cerró al restablecer.
      await ir(b, "/cuenta");
      await esperarRuta(b.page, "/iniciar-sesion");
      // Dos dispositivos: cerrar todos desde uno y comprobar el otro.
      const b1 = await nuevoActor("B-dispositivo1");
      const b2 = await nuevoActor("B-dispositivo2");
      await iniciarSesion(b1, E.cuentaB.correo, nueva);
      await iniciarSesion(b2, E.cuentaB.correo, nueva);
      await ir(b1, "/cuenta");
      // Cambio de contraseña dentro de la sesión.
      await ir(b1, "/cuenta/contrasena");
      await llenar(b1.page, "Contraseña actual", "incorrecta1");
      await llenar(b1.page, "Contraseña nueva", "Tercera-Clave-3");
      await llenar(b1.page, "Repite la contraseña nueva", "Tercera-Clave-3");
      await enviarFormulario(b1.page, "Cambiar contraseña");
      await esperarTexto(b1.page, "La contraseña actual no es correcta");
      await ir(b1, "/cuenta");
      await clic(b1.page, "En todos mis dispositivos");
      await confirmarDialogo(b1.page, "Cerrar todas las sesiones");
      await esperarRuta(b1.page, "/");
      await ir(b2, "/cuenta");
      await esperarRuta(b2.page, "/iniciar-sesion");
    },
  },
  {
    id: "R",
    titulo: "Responsive: sin desbordamiento horizontal ni errores de consola a 360 y 1280 px",
    async fn() {
      const a = E.A;
      const admin = await adminActor();
      afirmar(a, "requiere A");
      const id = E.perro?.id ?? "";
      const publicas = ["/", `/perros/${id}`, "/rescatistas", "/refugios", "/registro", "/registro-refugio", "/iniciar-sesion", "/recuperar-contrasena", "/recomendaciones"];
      const deUsuario = ["/cuenta", "/cuenta/contrasena", "/cuenta/correo", "/favoritos", "/mis-perros", "/perros/nuevo", "/mis-solicitudes", "/solicitudes-recibidas", "/test", "/verificacion", "/recomendaciones"];
      const deAdmin = ["/admin/verificaciones", "/admin/usuarios", "/admin/perros", "/admin/catalogos"];
      const problemas: string[] = [];
      for (const ancho of [360, 1280]) {
        for (const [actor, rutas] of [[a, [...publicas, ...deUsuario]], [admin, deAdmin]] as const) {
          await actor.page.setViewport({ width: ancho, height: 800 });
          for (const ruta of rutas) {
            await ir(actor, ruta);
            await espera(300);
            const m = await actor.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
            if (m.sw > m.iw + 1) {
              problemas.push(`${ancho}px ${ruta}: desborda (${m.sw} > ${m.iw})`);
              await captura(actor, `desborde-${ancho}-${ruta.replace(/\W+/g, "_")}`);
            }
          }
        }
      }
      // Menú de hamburguesa a 360 px.
      await a.page.setViewport({ width: 360, height: 800 });
      await ir(a, "/");
      await clic(a.page, "Menú", ".cabecera__hamburguesa");
      await esperarTexto(a.page, "Favoritos");
      await captura(a, "menu-360");
      await a.page.setViewport({ width: 1280, height: 900 });
      afirmar(!problemas.length, problemas.join("; "));
    },
  },
];

// ---------- Ejecución ----------

async function main() {
  const filtro = process.argv.slice(2).map((x) => x.toUpperCase());
  const aEjecutar = escenarios.filter((e) => !filtro.length || filtro.includes(e.id));
  navegador = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  console.log(`E2E web contra ${BASE} (marca ${MARCA})`);
  const resultados: { id: string; titulo: string; ok: boolean; detalle?: string }[] = [];
  for (const e of aEjecutar) {
    process.stdout.write(`\n[${e.id}] ${e.titulo}\n`);
    const t0 = Date.now();
    try {
      await e.fn();
      resultados.push({ id: e.id, titulo: e.titulo, ok: true });
      console.log(`  OK (${Math.round((Date.now() - t0) / 1000)} s)`);
    } catch (error) {
      const detalle = error instanceof Error ? error.message : String(error);
      resultados.push({ id: e.id, titulo: e.titulo, ok: false, detalle });
      console.log(`  FALLA: ${detalle}`);
      for (const a of actores) await captura(a, `falla-${e.id}`);
    }
  }
  console.log("\nConsola del navegador y respuestas 5xx");
  let sucio = false;
  for (const a of actores) {
    for (const l of new Set(a.consola)) {
      sucio = true;
      console.log(`  [${a.nombre}] consola: ${l}`);
    }
    for (const l of new Set(a.http5xx)) {
      sucio = true;
      console.log(`  [${a.nombre}] ${l}`);
    }
  }
  if (!sucio) console.log("  sin errores");
  console.log("\nResumen");
  for (const r of resultados) console.log(`  ${r.ok ? "PASA " : "FALLA"} [${r.id}] ${r.titulo}`);
  await navegador.close();
  process.exit(resultados.every((r) => r.ok) && !sucio ? 0 : 1);
}

void pagina;
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
