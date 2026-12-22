import { describe, expect, it } from 'vitest'
import { limpiarSalida, marcarSalida, salidaVoluntaria } from '../src/sesion/salida.ts'
import { CORREO_VALIDO, TELEFONO_VALIDO, edadTexto, errorContrasena, fechaLarga, haceAnios, hoyISO } from '../src/util/formato.ts'
import { rutaSegura } from '../src/util/navegacion.ts'
import { TODOS_LOS_ROLES, puede } from '../src/util/roles.ts'

describe('formato', () => {
  const hoy = new Date(2026, 11, 15)

  it('escribe la edad en meses o años', () => {
    expect(edadTexto('2026-12-01T12:00:00', hoy)).toBe('Recién nacido')
    expect(edadTexto('2026-11-10T12:00:00', hoy)).toBe('1 mes')
    expect(edadTexto('2026-09-20T12:00:00', hoy)).toBe('2 meses')
    expect(edadTexto('2025-12-01T12:00:00', hoy)).toBe('1 año')
    expect(edadTexto('2020-01-01T12:00:00', hoy)).toBe('6 años')
    expect(edadTexto('nada')).toBe('')
  })

  it('escribe fechas', () => {
    expect(fechaLarga('2026-12-15T12:00:00')).toMatch(/15 de diciembre de 2026/)
    expect(fechaLarga('nada')).toBe('')
    expect(hoyISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(Number(haceAnios(2).slice(0, 4))).toBe(Number(hoyISO().slice(0, 4)) - 2)
  })

  it('valida teléfono, correo y contraseña', () => {
    expect(TELEFONO_VALIDO.test('0991234567')).toBe(true)
    expect(CORREO_VALIDO.test('a@b')).toBe(false)
    expect(errorContrasena('a1')).toMatch(/8 caracteres/)
    expect(errorContrasena('abcdefgh')).toMatch(/letras y números/)
    expect(errorContrasena('12345678')).toMatch(/letras y números/)
    expect(errorContrasena('abcd1234')).toBeUndefined()
  })
})

describe('navegación y sesión', () => {
  it('solo vuelve a rutas internas', () => {
    expect(rutaSegura('/cuenta')).toBe('/cuenta')
    for (const v of [null, '', 'https://otro.com', '//otro.com']) expect(rutaSegura(v)).toBe('/')
  })

  it('recuerda un cierre de sesión voluntario', () => {
    marcarSalida()
    expect(salidaVoluntaria()).toBe(true)
    limpiarSalida()
    expect(salidaVoluntaria()).toBe(false)
  })
})

describe('permisos por rol', () => {
  const quienes = (f: (rol?: (typeof TODOS_LOS_ROLES)[number]) => boolean) => TODOS_LOS_ROLES.filter((r) => f(r))

  it('refleja la tabla de capacidades', () => {
    expect(quienes(puede.adoptar)).toEqual(['MIEMBRO', 'RESCATISTA', 'ADMINISTRADOR'])
    expect(quienes(puede.publicar)).toEqual(TODOS_LOS_ROLES)
    expect(quienes(puede.administrar)).toEqual(['ADMINISTRADOR'])
    expect(quienes(puede.solicitarVerificacion)).toEqual(['MIEMBRO'])
    expect(quienes(puede.eliminarCuenta)).toEqual(['MIEMBRO', 'RESCATISTA', 'REFUGIO'])
    for (const f of Object.values(puede)) expect(f(undefined)).toBe(false)
  })
})
