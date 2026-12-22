import { describe, expect, it } from 'vitest'
import { ApiError, errorDeRespuesta, esApiError, esCancelacion, normalizarDetalles } from '../src/api/errores.ts'

describe('normalizarDetalles', () => {
  it('acepta lista, objeto y { campos }', () => {
    expect(normalizarDetalles([{ campo: 'nombre', mensaje: 'Falta' }, { path: 'peso', message: 'Alto' }])).toEqual({ nombre: 'Falta', peso: 'Alto' })
    expect(normalizarDetalles({ campos: { nombre: ['Falta'], peso: 'Alto' } })).toEqual({ nombre: 'Falta', peso: 'Alto' })
  })

  it('ignora lo que no entiende', () => {
    expect(normalizarDetalles(undefined)).toEqual({})
    expect(normalizarDetalles('texto')).toEqual({})
    expect(normalizarDetalles([null, 'x', { campo: 1, mensaje: 'x' }])).toEqual({})
    expect(normalizarDetalles({ n: 5, lista: [7] })).toEqual({})
  })
})

describe('errorDeRespuesta', () => {
  it('usa el contrato del servidor si viene', () => {
    const e = errorDeRespuesta(409, { codigo: 'CONFLICTO', mensaje: 'Ya existe', detalles: { nombre: 'Repetido' } })
    expect(e).toMatchObject({ codigo: 'CONFLICTO', mensaje: 'Ya existe', estado: 409, campos: { nombre: 'Repetido' } })
    expect(esApiError(e)).toBe(true)
  })

  it('usa el mensaje por defecto según el estado', () => {
    expect(errorDeRespuesta(404, null).codigo).toBe('NO_ENCONTRADO')
    expect(errorDeRespuesta(418, { mensaje: '' }).codigo).toBe('ERROR_INTERNO')
  })

  it('distingue una cancelación', () => {
    expect(esCancelacion(new DOMException('x', 'AbortError'))).toBe(true)
    expect(esCancelacion(new ApiError('CONFLICTO', 'x', 409))).toBe(false)
  })
})
