import { afterEach, describe, expect, it, vi } from 'vitest'
import { carga } from '../src/api/carga.ts'
import { alNoAutenticado, http, peticion } from '../src/api/cliente.ts'

const respuesta = (status: number, cuerpo?: string) => new Response(status === 204 ? null : cuerpo, { status })
const simularFetch = (f: (url: string, init: RequestInit) => Promise<Response>) => {
  const fetchFalso = vi.fn(f)
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}
/** Un `fetch` que solo termina cuando se cancela. */
const colgado = (_url: string, init: RequestInit) =>
  new Promise<Response>((_, rechazar) => {
    const cancelar = () => rechazar(new DOMException('cancelada', 'AbortError'))
    if (init.signal!.aborted) cancelar()
    else init.signal!.addEventListener('abort', cancelar)
  })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  alNoAutenticado(null)
})

describe('peticion', () => {
  it('envía la cookie, arma la consulta sin vacíos y devuelve el JSON', async () => {
    const f = simularFetch(async () => respuesta(200, '{"ok":true}'))
    await expect(http.get('/api/dogs', { consulta: { q: 'luna', pagina: 2, raza: '', color: undefined, x: null } })).resolves.toEqual({ ok: true })
    expect(f.mock.calls[0][0]).toBe('/api/dogs?q=luna&pagina=2')
    expect(f.mock.calls[0][1]).toMatchObject({ method: 'GET', credentials: 'include' })
    await http.get('/api/dogs', { consulta: {} })
    expect(f.mock.calls[1][0]).toBe('/api/dogs')
  })

  it('envía JSON en POST y PUT, y admite 204 o cuerpos que no son JSON', async () => {
    const f = simularFetch(async (_u, init) => (init.method === 'DELETE' ? respuesta(204) : respuesta(200, 'no es json')))
    await expect(http.post('/a', { n: 1 })).resolves.toBeUndefined()
    await http.put('/a', { n: 2 })
    await expect(http.delete('/a')).resolves.toBeUndefined()
    expect(f.mock.calls[0][1].body).toBe('{"n":1}')
    expect(f.mock.calls[0][1].headers).toMatchObject({ 'Content-Type': 'application/json' })
  })

  it('envía un archivo como multipart, con el nombre de campo indicado', async () => {
    const f = simularFetch(async () => respuesta(200, ''))
    const archivo = new File(['x'], 'foto.jpg')
    await peticion('POST', '/fotos', { archivo })
    await peticion('POST', '/fotos', { archivo, campoArchivo: 'foto' })
    expect((f.mock.calls[0][1].body as FormData).has('file')).toBe(true)
    expect((f.mock.calls[1][1].body as FormData).has('foto')).toBe(true)
  })

  it('traduce el error y avisa del 401 salvo que se pida lo contrario', async () => {
    simularFetch(async () => respuesta(401, '{}'))
    const alSalir = vi.fn()
    alNoAutenticado(alSalir)
    await expect(http.get('/yo')).rejects.toMatchObject({ codigo: 'NO_AUTENTICADO', estado: 401 })
    await expect(http.get('/yo', { sin401: true })).rejects.toMatchObject({ estado: 401 })
    expect(alSalir).toHaveBeenCalledTimes(1)
  })

  it('distingue sin conexión, tiempo agotado y cancelación', async () => {
    simularFetch(async () => {
      throw new TypeError('red')
    })
    await expect(http.get('/a')).rejects.toMatchObject({ codigo: 'SIN_CONEXION' })

    vi.useFakeTimers()
    simularFetch(colgado)
    const lenta = expect(http.get('/a', { tiempoMs: 10 })).rejects.toMatchObject({ codigo: 'TIEMPO_AGOTADO' })
    await vi.advanceTimersByTimeAsync(11)
    await lenta

    const ctl = new AbortController()
    const cancelada = expect(http.get('/a', { signal: ctl.signal })).rejects.toMatchObject({ name: 'AbortError' })
    ctl.abort()
    await cancelada
    await expect(http.get('/a', { signal: ctl.signal })).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('cuenta las peticiones en curso, salvo las silenciosas', async () => {
    simularFetch(async () => respuesta(204))
    const vistos: number[] = []
    const dejar = carga.suscribir(() => vistos.push(carga.leer()))
    await http.get('/a')
    await http.get('/a', { silenciosa: true })
    dejar()
    carga.fin()
    expect(vistos).toEqual([1, 0])
    expect(carga.leer()).toBe(0)
  })
})
