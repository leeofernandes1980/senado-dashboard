// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Recursos from './Recursos'

afterEach(cleanup)

const texto = (situacao: Parameters<typeof Recursos>[0]['situacao']) =>
  render(<Recursos ano={2026} situacao={situacao} />).container.textContent?.replace(/\s+/g, ' ') ?? ''

describe('Recursos', () => {
  it('mostra gastos fora da cota, benefícios, equipe e a data do dado', () => {
    const t = texto({
      estado: 'ok',
      recursos: {
        foraDaCota: [{ recurso: 'Correios', valor: 1234.5 }],
        totalForaDaCota: 1234.5,
        auxilioMoradia: false,
        imovelFuncional: true,
        equipe: [{ local: 'Gabinete', quantidade: 19, vinculos: [{ vinculo: 'Efetivo', quantidade: 3 }] }],
        atualizadoEm: '2027-01-02T12:00:00Z',
      },
    })
    for (const parte of ['Correios', '1.234,50', 'Não entram no total da CEAPS', 'Gabinete', '19', '02/01/2027']) {
      expect(t).toContain(parte)
    }
    expect(t).toContain('Auxílio-moradia: não utilizou')
    expect(t).toContain('Imóvel funcional: utilizou')
  })

  it('não afirma valor zero quando não há dados ou a fonte falhou', () => {
    expect(texto({ estado: 'sem-dados' })).toContain('Sem dados de outros recursos para este senador em 2026')
    cleanup()
    expect(texto({ estado: 'indisponivel' })).toContain('temporariamente indisponíveis')
    expect(texto({ estado: 'indisponivel' })).not.toContain('R$')
  })
})
