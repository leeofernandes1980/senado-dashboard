import { describe, expect, it } from 'vitest'
import { buscarRecursos, situacaoDosRecursos } from './leitura'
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

describe('situacaoDosRecursos', () => {
  it('distingue falha, senador sem dados e com dados', () => {
    expect(situacaoDosRecursos(null, 1)).toEqual({ estado: 'indisponivel' })
    expect(situacaoDosRecursos(arquivo, 2)).toEqual({ estado: 'sem-dados' })
    expect(situacaoDosRecursos(arquivo, 1)).toEqual({ estado: 'ok', recursos: senador })
  })
})
