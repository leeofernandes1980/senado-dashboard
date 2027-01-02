import { describe, expect, it } from 'vitest'
import { anosDoPerfil, buscarRecursos, situacaoDosRecursos } from './leitura'
import type { RecursosAno, RecursosSenador } from './snapshot'

const senador: RecursosSenador = {
  foraDaCota: [], totalForaDaCota: 0, auxilioMoradia: false, imovelFuncional: true, equipe: [],
}
const arquivo: RecursosAno = { versao: 1, ano: 2026, geradoEm: '2027-01-02T00:00:00Z', senadores: { '1': senador } }
const responde = (corpo: unknown, status = 200) =>
  (async () => new Response(JSON.stringify(corpo), { status })) as unknown as typeof fetch

describe('buscarRecursos', () => {
  it('lê o arquivo do ano', async () => {
    expect(await buscarRecursos(2026, responde(arquivo))).toEqual(arquivo)
  })

  it.each([
    ['outro ano', responde({ ...arquivo, ano: 2025 })],
    ['formato inesperado', responde({ anos: [] })],
    ['arquivo inexistente', responde({}, 404)],
  ])('devolve null com %s', async (_, fetcher) => {
    expect(await buscarRecursos(2026, fetcher)).toBeNull()
  })
})

describe('anosDoPerfil', () => {
  it('abre no ano mais recente com CEAPS e oferece também os anos só com outros recursos', () => {
    expect(anosDoPerfil(null, [2026, 2025], [2027, 2026])).toEqual({ ano: 2026, anos: [2027, 2026, 2025] })
  })

  it('respeita o ano pedido que só tem outros recursos', () => {
    expect(anosDoPerfil(2027, [2026], [2027]).ano).toBe(2027)
  })

  it('sem nenhuma CEAPS, abre no ano mais recente com outros recursos', () => {
    expect(anosDoPerfil(null, [], [2026, 2027])).toEqual({ ano: 2027, anos: [2027, 2026] })
  })

  it('ignora ano pedido sem dados e devolve null quando não há nenhum', () => {
    expect(anosDoPerfil(2019, [2026], []).ano).toBe(2026)
    expect(anosDoPerfil(2026, [], [])).toEqual({ ano: null, anos: [] })
  })
})

describe('situacaoDosRecursos', () => {
  it('distingue falha, senador sem dados e com dados', () => {
    expect(situacaoDosRecursos(null, 1)).toEqual({ estado: 'indisponivel' })
    expect(situacaoDosRecursos(arquivo, 2)).toEqual({ estado: 'sem-dados' })
    expect(situacaoDosRecursos(arquivo, 1)).toEqual({ estado: 'ok', recursos: senador })
  })
})
