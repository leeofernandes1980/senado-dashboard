import { describe, expect, it } from 'vitest'
import { lerDetalhe, lerVotacoesDaMateria } from './detalhe'

describe('lerDetalhe', () => {
  const api = {
    id: 1,
    identificacao: 'PEC 1/2025',
    tramitando: 'Não',
    documento: { indexacao: ' ALTERAÇÃO ,  FUNDO , .', url: 'javascript:x' },
    deliberacao: {},
    autoriaIniciativa: [
      { autor: 'B', ordem: 2, siglaTipo: 'DEPUTADO', codigoParlamentar: 7 },
      { autor: 'A', ordem: 1, siglaTipo: 'LIDER', siglaCargo: 'SENADOR', codigoParlamentar: 5 },
    ],
    autuacoes: [
      { informesLegislativos: [{ id: 1, data: '2025-01-01 10:00:00' }] },
      { informesLegislativos: [{ id: 2, data: '2025-02-01 10:00:00', colegiado: { sigla: 'PLEN' } }] },
    ],
  }

  it('ordena autores e só aponta perfil para senador', () => {
    expect(lerDetalhe(api).autores.map((a) => [a.nome, a.senador])).toEqual([['A', 5], ['B', null]])
  })

  it('junta as tramitações, da mais recente para a mais antiga', () => {
    expect(lerDetalhe(api).tramitacao.map((t) => [t.id, t.local])).toEqual([[2, 'PLEN'], [1, null]])
  })

  it('trata campos ausentes e descarta endereço que não seja https', () => {
    const d = lerDetalhe(api)
    expect(d).toMatchObject({ tramitando: false, decisao: null, norma: null, documento: null, ementa: '' })
    expect(d.palavrasChave).toEqual(['ALTERAÇÃO', 'FUNDO'])
    expect(() => lerDetalhe({ status: 404 })).toThrow()
  })
})

describe('lerVotacoesDaMateria', () => {
  it('ordena da mais recente para a mais antiga', () => {
    const v = lerVotacoesDaMateria([
      { codigoSessaoVotacao: 1, dataSessao: '2025-03-11T00:00:00' },
      { codigoSessaoVotacao: 2, dataSessao: '2025-03-11', votacaoSecreta: 'S' },
    ])
    expect(v.map((x) => [x.id, x.data, x.secreta])).toEqual([[2, '2025-03-11', true], [1, '2025-03-11', false]])
    expect(() => lerVotacoesDaMateria({})).toThrow()
  })
})
