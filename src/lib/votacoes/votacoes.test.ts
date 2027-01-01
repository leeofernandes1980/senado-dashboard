import { describe, expect, it } from 'vitest'
import { agruparVotos, rotuloVoto, votosDoSenador } from './leitura'
import { aindaSemVotacoes, montarSnapshot, validarVotacoes } from './snapshot'

const voto = (codigoParlamentar: number, siglaVotoParlamentar: string) => ({
  codigoParlamentar, siglaVotoParlamentar, nomeParlamentar: `S${codigoParlamentar}`, siglaPartidoParlamentar: 'AAA',
  siglaUFParlamentar: 'AM',
})
const votacao = (codigoSessaoVotacao: number, dataSessao: string, votos: unknown = []) => ({
  codigoSessaoVotacao, dataSessao, votacaoSecreta: 'N', votos,
})
const api = [
  votacao(1, '2026-03-01', [voto(1, 'NCom'), voto(2, 'Não'), voto(3, 'Sim')]),
  votacao(2, '2026-04-01T14:00:00', [voto(1, 'Sim')]),
  votacao(3, '2026-02-01', null),
]
const s = montarSnapshot(2026, api)

describe('votações', () => {
  it('ordena da mais recente à mais antiga e aceita votação sem lista de votos', () => {
    expect(s.votacoes.map((v) => [v.id, v.data, v.votos.length])).toEqual([
      [2, '2026-04-01', 1],
      [1, '2026-03-01', 3],
      [3, '2026-02-01', 0],
    ])
    expect(s.senadores['1']).toEqual(['S1', 'AM'])
  })

  it('conta os totais das abertas nos votos e mantém os enviados nas secretas', () => {
    expect([s.votacoes[1].sim, s.votacoes[1].nao, s.votacoes[1].abstencao]).toEqual([1, 1, 0])
    expect(s.votacoes[2].sim).toBeNull()
    const secreta = { ...votacao(9, '2026-01-01', [voto(1, 'Votou')]), votacaoSecreta: 'S', totalVotosSim: 56 }
    expect(montarSnapshot(2026, [secreta]).votacoes[0]).toMatchObject({ sim: 56, nao: null })
  })

  it.each([
    ['resposta que não é lista', {}],
    ['outro ano', [votacao(1, '2025-01-01')]],
    ['id repetido', [votacao(1, '2026-01-01'), votacao(1, '2026-01-02')]],
  ])('rejeita %s', (_, resposta) => {
    expect(() => montarSnapshot(2026, resposta)).toThrow('rejeitadas')
  })

  it('travas: ano vazio e queda; começo do ano corrente é tolerado', () => {
    const vazio = montarSnapshot(2027, [])
    const base = { anoAtual: 2027, mesAtual: 1, existeAnterior: false }
    expect(aindaSemVotacoes(vazio, base)).toBe(true)
    expect(aindaSemVotacoes(vazio, { ...base, mesAtual: 4 })).toBe(false)
    expect(() => validarVotacoes(vazio)).toThrow('nenhuma votação')
    expect(() => validarVotacoes(s, { votacoes: Array(10) })).toThrow('menos votações')
  })

  it('agrupa os votos dados antes das ausências e conta o senador', () => {
    expect(agruparVotos(s.votacoes[1]).map(([sigla]) => sigla)).toEqual(['Sim', 'Não', 'NCom'])
    const r = votosDoSenador(s, 1)
    expect(r.linhas.map((l) => [l.votacao.id, l.voto])).toEqual([[2, 'Sim'], [1, 'NCom']])
    expect(rotuloVoto('XYZ')).toBe('XYZ')
  })
})
