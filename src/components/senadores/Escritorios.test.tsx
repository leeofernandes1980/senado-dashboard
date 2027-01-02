// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Escritorios from './Escritorios'

afterEach(cleanup)

const texto = (escritorios: Parameters<typeof Escritorios>[0]['escritorios']) =>
  render(<Escritorios escritorios={escritorios} />).container.textContent ?? ''

describe('Escritorios', () => {
  it('mostra endereço e telefone', () => {
    const t = texto([{ nome: 'Escritório nº 1', endereco: 'RUA A, 1', telefone: '(68) 0000-0000' }])
    for (const parte of ['Escritório nº 1', 'RUA A, 1', '(68) 0000-0000']) expect(t).toContain(parte)
  })

  it('distingue lista sem o nome de falha da fonte, sem afirmar que não há escritório', () => {
    expect(texto([])).toContain('Não encontramos escritório de apoio')
    cleanup()
    expect(texto(null)).toContain('temporariamente indisponíveis')
  })
})
