import { describe, expect, it } from 'vitest'
import type { DetalheCeaps } from './detalhe'
import { detalheDoSenador, situacaoDasDespesas } from './leitura'
import type { SnapshotCeaps } from './snapshot'

const resumo = (ano: number, ids: number[]) =>
  ({ versao: 1, ano, geradoEm: `${ano}-12-31T00:00:00Z`, senadores: ids.map((id) => ({ id })) }) as SnapshotCeaps

describe('detalheDoSenador', () => {
  const senador = { porMes: [], fornecedores: [] }
  const detalhe: DetalheCeaps = { versao: 1, ano: 2025, geradoEm: '2027-01-02T09:00:00Z', senadores: { '1': senador } }

  it('usa o detalhe da mesma geração do resumo', () => {
    expect(detalheDoSenador(detalhe, '2027-01-02T09:00:00Z', 1)).toBe(senador)
  })

  it('recusa o detalhe de outra geração', () => {
    expect(detalheDoSenador(detalhe, '2027-01-01T09:00:00Z', 1)).toBeNull()
  })

  it('é null sem arquivo ou sem o senador', () => {
    expect(detalheDoSenador(null, '2027-01-02T09:00:00Z', 1)).toBeNull()
    expect(detalheDoSenador(detalhe, '2027-01-02T09:00:00Z', 2)).toBeNull()
  })
})

describe('situacaoDasDespesas', () => {
  it('índice que falhou é indisponibilidade, não ausência de despesas', () => {
    expect(situacaoDasDespesas(null, [], 1)).toMatchObject({ indiceFalhou: true, semDespesas: 'indisponivel' })
  })

  it('resumo que falhou é indisponibilidade e o ano é apontado', () => {
    expect(situacaoDasDespesas([2025, 2024], [resumo(2025, [2]), null], 1)).toMatchObject({
      comDespesa: [],
      anosComFalha: [2024],
      semDespesas: 'indisponivel',
    })
  })

  it('só afirma que não há despesas quando tudo carregou', () => {
    expect(situacaoDasDespesas([2025], [resumo(2025, [2])], 1)).toMatchObject({
      indiceFalhou: false,
      anosComFalha: [],
      semDespesas: 'nao-ha',
    })
  })

  it('devolve os anos com despesa do senador', () => {
    const s = situacaoDasDespesas([2025, 2024], [resumo(2025, [1]), null], 1)
    expect(s.comDespesa.map((d) => [d.ano, d.senador.id])).toEqual([[2025, 1]])
    expect(s).toMatchObject({ anosComFalha: [2024], semDespesas: null })
    expect(situacaoDasDespesas([2025], [resumo(2025, [1])], 1)).toMatchObject({ anosComFalha: [], semDespesas: null })
  })
})
