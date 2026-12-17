/**
 * Puebla el sistema local con los datos de ejemplo de `src/api/mock/datos.ts`.
 *   npm run poblar:local        (con los cuatro `local-run.ts --conectado` encendidos y sin datos)
 *
 * Entra por las APIs y no por las bases: las de Auth y Dogs viven en la memoria de cada proceso, y así se
 * aplican las reglas, las fotos y los eventos reales. Solo habla con 127.0.0.1.
 * Límite: las fechas de publicación y de solicitud son las de la carga; no se pueden fijar desde la API.
 */
import { deflateSync } from 'node:zlib'
import { colores, perros, razas, solicitudes, usuarios, verificaciones, type PerroMock } from './src/api/mock/datos.ts'
import type { RespuestasTest } from './src/api/tipos.ts'

const SERVICIOS = { auth: 3001, dogs: 3002, requests: 3003, recommendation: 3004 } as const
type Servicio = keyof typeof SERVICIOS
const ADMIN = { correo: 'admin@example.com', contrasena: 'AdminLocal1234' } // la crea auth/local-run.ts
const PERROS_EXTRA = 22 // con los de ejemplo suman 30 disponibles: el listado muestra 24 por página

class Aviso extends Error {}

// ---------- HTTP ----------

const sesiones = new Map<string, string>()

/** Petición como un usuario (por correo) o como visitante. Falla con el mensaje del servicio. */
async function pedir<T = any>(servicio: Servicio, metodo: string, ruta: string, cuerpo?: unknown, correo?: string): Promise<T> {
  const cookie = correo ? sesiones.get(correo) : undefined
  const esFormulario = cuerpo instanceof FormData
  const r = await fetch(`http://127.0.0.1:${SERVICIOS[servicio]}${ruta}`, {
    method: metodo,
    headers: {
      origin: 'http://localhost:5173',
      ...(cookie ? { cookie } : {}),
      ...(cuerpo && !esFormulario ? { 'content-type': 'application/json' } : {}),
    },
    body: esFormulario ? cuerpo : cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  const texto = await r.text()
  if (!r.ok) throw new Error(`${metodo} ${servicio}${ruta} -> ${r.status} ${texto}`)
  const nueva = ruta === '/login' ? r.headers.get('set-cookie')?.split(';')[0] : undefined
  if (nueva) sesiones.set((cuerpo as { correo: string }).correo, nueva)
  return (texto ? JSON.parse(texto) : undefined) as T
}

const entrar = (correo: string, contrasena: string) => pedir('auth', 'POST', '/login', { correo, contrasena })

// ---------- Comprobaciones ----------

async function comprobar() {
  for (const servicio of Object.keys(SERVICIOS) as Servicio[]) {
    const salud = await pedir(servicio, 'GET', '/health').catch(() => null)
    if (!salud) throw new Aviso(`${servicio} no responde en el puerto ${SERVICIOS[servicio]}. Enciéndelo con: npx tsx local-run.ts --conectado`)
    if (salud.service !== servicio || salud.stage !== 'local') throw new Aviso(`Lo que responde en el puerto ${SERVICIOS[servicio]} no es ${servicio} en local.`)
  }
  await pedir('auth', 'GET', '/_local/correos').catch(() => {
    throw new Aviso('Auth no expone /_local/correos. Actualiza su local-run.ts y enciéndelo con --conectado.')
  })
  await entrar(ADMIN.correo, ADMIN.contrasena)
  const deEjemplo = new Set(usuarios.map((u) => u.correo))
  const cuentas = await pedir<any>('auth', 'GET', '/users', undefined, ADMIN.correo)
  const pendientes = await pedir<unknown[]>('requests', 'GET', '/verifications', undefined, ADMIN.correo)
  const { total } = await pedir('dogs', 'GET', '/?incluirEliminados=true&limite=1', undefined, ADMIN.correo)
  const yaEsta = JSON.stringify(cuentas).split('"').some((t) => deEjemplo.has(t))
  if (yaEsta || total > 0 || pendientes.length > 0)
    throw new Aviso(
      'Ya hay datos locales. Para empezar de cero: detén los cuatro servicios, ejecuta `docker compose restart` en\n' +
        'adogtame-requests-ms y adogtame-recommendation-ms, enciéndelos de nuevo y repite este comando.',
    )
}

// ---------- Fotos ----------

const crc = (b: Buffer) => {
  let c = ~0
  for (const x of b) {
    c ^= x
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0)
  }
  return ~c >>> 0
}
const trozo = (tipo: string, datos: Buffer) => {
  const cuerpo = Buffer.concat([Buffer.from(tipo), datos])
  const largo = Buffer.alloc(4)
  largo.writeUInt32BE(datos.length)
  const suma = Buffer.alloc(4)
  suma.writeUInt32BE(crc(cuerpo))
  return Buffer.concat([largo, cuerpo, suma])
}
/** PNG de 400x300 con una huella sobre un color: los servicios no aceptan los SVG de los datos de ejemplo. */
function foto(semilla: number): Blob {
  const [ancho, alto] = [400, 300]
  const tono = (semilla * 47) % 360
  const color = [0, 120, 240].map((g) => Math.round(205 + 35 * Math.cos(((tono - g) * Math.PI) / 180)))
  const huella = [[200, 185, 58, 46], [125, 130, 24, 32], [172, 90, 24, 34], [228, 90, 24, 34], [275, 130, 24, 32]]
  const filas = Buffer.alloc(alto * (1 + ancho * 3))
  for (let y = 0; y < alto; y++)
    for (let x = 0; x < ancho; x++) {
      const dentro = huella.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1)
      const i = y * (1 + ancho * 3) + 1 + x * 3
      for (let k = 0; k < 3; k++) filas[i + k] = dentro ? color[k] * 0.55 : color[k]
    }
  const cabecera = Buffer.alloc(13)
  cabecera.writeUInt32BE(ancho, 0)
  cabecera.writeUInt32BE(alto, 4)
  cabecera.set([8, 2, 0, 0, 0], 8)
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    trozo('IHDR', cabecera),
    trozo('IDAT', deflateSync(filas)),
    trozo('IEND', Buffer.alloc(0)),
  ])
  return new Blob([png], { type: 'image/png' })
}
async function subirFoto(semilla: number, correo: string): Promise<string> {
  const f = new FormData()
  f.append('file', foto(semilla), 'foto.png')
  return (await pedir('dogs', 'POST', '/photos', f, correo)).clave
}

// ---------- Datos adicionales ----------

const de = <T>(lista: readonly T[], i: number) => lista[i % lista.length]
const haceMeses = (meses: number) => {
  const d = new Date()
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() - meses)
  return d.toISOString().slice(0, 10)
}
const NOMBRES = ['Toby', 'Lola', 'Max', 'Nina', 'Rocky', 'Maya', 'Zeus', 'Coco', 'Jack', 'Frida', 'Duke', 'Mía', 'Balto', 'Pelusa', 'Otto', 'Greta', 'Lucas', 'Perla', 'Rex', 'Dana', 'Chester', 'Kiara']
/** Siempre los mismos, combinando tamaño, edad, sexo, pelaje y cuidados para probar filtros y recomendaciones. */
const extras: Partial<PerroMock>[] = Array.from({ length: PERROS_EXTRA }, (_, i) => {
  const tamano = de(['pequeno', 'mediano', 'grande'] as const, i)
  return {
    nombre: `${de(NOMBRES, i)}${i >= NOMBRES.length ? ` ${i}` : ''}`,
    idPublicador: de(['u-refugio', 'u-rescatista'], i),
    fechaNacimiento: haceMeses(de([4, 9, 18, 30, 50, 75, 110, 140], i)),
    tamano,
    pesoKg: { pequeno: 5, mediano: 14, grande: 28 }[tamano] + (i % 4),
    pelaje: de(['corto', 'mediano', 'largo'] as const, Math.floor(i / 3)),
    sexo: de(['hembra', 'macho'] as const, Math.floor(i / 2)),
    ubicacion: de(['Quito', 'Cumbayá, Quito', 'Sangolquí', 'Guayaquil', 'Cuenca'], i),
    vacunasAlDia: i % 4 !== 0,
    esterilizado: i % 3 !== 0,
    descripcion: de(['Le encanta jugar y pasear.', 'Tranquilo y cariñoso, ideal para departamento.', 'Busca una familia con paciencia.'], i),
    caracteristicas: de(['Sociable con otros perros.', 'Convive con gatos.', 'Camina bien con correa.'], i),
    necesidadesEspeciales: i % 7 === 3 ? 'Necesita medicación diaria.' : '',
  }
})

const TEST_LUCIA: RespuestasTest = { ritmo: 0, dedicacion: 0, vivienda: 'casa_con_patio', horasSolo: 'menos_4', aceptaNecesidades: true, experiencia: 0 }

// ---------- Carga ----------

async function poblar() {
  await comprobar()

  // Cuentas: las crea el administrador y se activan con el enlace de su correo.
  const idUsuario = new Map<string, string>()
  const correoDe = new Map(usuarios.map((u) => [u.idUsuario, u.correo]))
  for (const u of usuarios) {
    const creada = await pedir('auth', 'POST', '/users', { correo: u.correo, rol: u.rol, ...u.perfil }, ADMIN.correo)
    idUsuario.set(u.idUsuario, creada.idUsuario)
    const correos = await pedir<any[]>('auth', 'GET', '/_local/correos')
    const enlace = correos.findLast((c) => c.datos.para === u.correo && c.datos.plantilla === 'definirContrasena').datos.datos.enlace
    await pedir('auth', 'POST', '/password/define', { token: new URL(enlace).searchParams.get('token'), contrasena: u.contrasena })
    await entrar(u.correo, u.contrasena)
  }
  // Una cuenta sin confirmar, para probar ese aviso al iniciar sesión.
  await pedir('auth', 'POST', '/register', { nombre: 'Sin Confirmar', correo: 'sinconfirmar@demo.test', contrasena: 'Demo1234', telefono: '0990000000', fechaNacimiento: '1995-05-10' })
  console.log(`Cuentas: ${usuarios.length + 1}`)

  // Los catálogos reales tienen otros identificadores: se buscan por nombre, y si no existe se usa uno cualquiera.
  const catalogo = async (tipo: 'breeds' | 'colors', ejemplo: { id: number; nombre: string }[]) => {
    const reales = await pedir<{ id: number; nombre: string }[]>('dogs', 'GET', `/catalogs/${tipo}`)
    return (id: number | undefined, i: number) => {
      const nombre = ejemplo.find((e) => e.id === id)?.nombre.toLowerCase()
      return (reales.find((r) => nombre && nombre.startsWith(r.nombre.toLowerCase())) ?? reales.find((r) => nombre && r.nombre.toLowerCase().startsWith(nombre)) ?? de(reales, i * 5)).id
    }
  }
  const raza = await catalogo('breeds', razas)
  const color = await catalogo('colors', colores)

  // Perros: primero los adicionales y al final los de ejemplo más recientes, para que encabecen el listado.
  const deEjemplo = [...perros].sort((a, b) => a.fechaPublicacion.localeCompare(b.fechaPublicacion))
  const idPerro = new Map<string, string>()
  for (const [i, p] of [...extras, ...deEjemplo].entries()) {
    const publicador = correoDe.get(p.idPublicador!)!
    const fotos: string[] = []
    for (let n = 0; n < (p.fotos?.length ?? 1); n++) fotos.push(await subirFoto(i * 3 + n, publicador))
    const { idRaza, idColor, nombre, fechaNacimiento, tamano, pesoKg, pelaje, sexo, ubicacion, vacunasAlDia, esterilizado, descripcion, caracteristicas, necesidadesEspeciales } = p
    const creado = await pedir('dogs', 'POST', '/', {
      nombre, fechaNacimiento, tamano, pesoKg, pelaje, sexo, ubicacion, vacunasAlDia, esterilizado, descripcion, caracteristicas, necesidadesEspeciales,
      idRaza: raza(idRaza, i), idColor: color(idColor, i), fotos,
    }, publicador)
    if (p.idPerro) idPerro.set(p.idPerro, creado.idPerro)
  }
  console.log(`Perros: ${extras.length + perros.length}`)

  // Favoritos, test y solicitudes de adopción en todos sus estados. Aceptar una marca el perro como adoptado.
  const [persona, lucia] = [correoDe.get('u-persona')!, correoDe.get('u-lucia')!]
  for (const p of ['p-luna', 'p-simba']) await pedir('dogs', 'PUT', `/${idPerro.get(p)}/favorite`, undefined, persona)
  await pedir('recommendation', 'PUT', '/test', TEST_LUCIA, lucia)
  const adopciones = [
    ...solicitudes,
    { idPerro: 'p-thor', idPublicador: 'u-rescatista', idSolicitante: 'u-persona', estado: 'rechazada' as const },
    { idPerro: 'p-kira', idPublicador: 'u-rescatista', idSolicitante: 'u-persona', estado: 'cancelada' as const },
  ]
  const accion = { pendiente: undefined, aceptada: 'accept', rechazada: 'reject', cancelada: 'cancel' }
  for (const s of adopciones) {
    const solicitante = correoDe.get(s.idSolicitante)!
    const { idSolicitud } = await pedir('requests', 'POST', '/adoptions', { idPerro: idPerro.get(s.idPerro), confirmacion: true }, solicitante)
    if (accion[s.estado]) await pedir('requests', 'POST', `/adoptions/${idSolicitud}/${accion[s.estado]}`, {}, s.estado === 'cancelada' ? solicitante : correoDe.get(s.idPublicador)!)
  }
  console.log(`Solicitudes de adopción: ${adopciones.length}`)

  // Verificaciones pendientes, para la cola del administrador.
  for (const v of verificaciones) {
    if (v.tipo === 'rescatista') await pedir('requests', 'POST', '/verifications/rescuer', {}, correoDe.get(v.idUsuario!)!)
    else await pedir('requests', 'POST', '/verifications/shelter', { nombreInstitucion: v.nombre, correo: v.correo, telefono: v.telefono, ubicacion: v.ubicacion, descripcion: v.descripcion, paginaWeb: v.paginaWeb })
  }
  console.log(`Verificaciones pendientes: ${verificaciones.length}`)

  // Al final, las bajas: sus perros dejan de mostrarse por el evento `CuentaEliminada`.
  for (const u of usuarios.filter((x) => x.eliminado)) await pedir('auth', 'DELETE', `/users/${idUsuario.get(u.idUsuario)}`, undefined, ADMIN.correo)

  console.log('\nListo. Cuentas para entrar en http://localhost:5173:')
  console.table([
    { rol: 'ADMINISTRADOR', correo: ADMIN.correo, contrasena: ADMIN.contrasena, nota: '' },
    ...usuarios.map((u) => ({ rol: u.rol, correo: u.correo, contrasena: u.contrasena, nota: u.eliminado ? 'dada de baja: no puede entrar' : '' })),
    { rol: 'MIEMBRO', correo: 'sinconfirmar@demo.test', contrasena: 'Demo1234', nota: 'correo sin confirmar: no puede entrar' },
  ])
}

poblar().catch((error) => {
  console.error(error instanceof Aviso ? error.message : error)
  if (!(error instanceof Aviso)) console.error('\nLa carga quedó a medias: reinicia los servicios y los contenedores antes de repetirla.')
  process.exitCode = 1
})