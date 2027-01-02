import { describe, expect, it } from 'vitest'
import { gerarRecursos, lerRecursos, type RecursosAno } from './snapshot'

const api = ({ fora = 100, equipe = 5, moradia = 'Não utilizou', cota = 50 } = {}) => ({
  data: [
    {
      cotas: { despesas: [{ recurso: 'Passagens', valor: cota }], totalValor: cota },
      gastosNaoInclusos: {
        despesas: [
          { recurso: 'Correios', valor: fora },
          { recurso: 'Diárias', valor: 0 },
        ],
        totalValor: fora,
      },
      beneficios: [
        { beneficio: 'Auxílio-Moradia', utilizacao: moradia },
        { beneficio: 'Imóvel Funcional', utilizacao: 'Não utilizou' },
      ],
      pessoal: equipe
        ? [{ local: 'Gabinete', quantidade: equipe, vinculos: [{ vinculo: 'Efetivo', quantidade: equipe }] }]
        : [],
    },
  ],
})

const agora = () => new Date('2027-01-05T12:00:00Z')
const gerar = (
  respostas: Record<number, unknown>,
  anterior?: RecursosAno,
  emExercicio: number[] = []
) =>
  gerarRecursos(2026, {
    ids: Object.keys(respostas).map(Number),
    emExercicio,
    anterior,
    agora,
    buscar: async (id) => {
      const r = respostas[id]
      if (r instanceof Error) throw r
      return r
    },
  })

describe('lerRecursos', () => {
  it('guarda gastos fora da cota, benefícios e equipe, sem a cota e sem zeros', () => {
    expect(lerRecursos(api({ moradia: 'Utilizou' }))).toEqual({
      foraDaCota: [{ recurso: 'Correios', valor: 100 }],
      totalForaDaCota: 100,
      auxilioMoradia: true,
      imovelFuncional: false,
      equipe: [{ local: 'Gabinete', quantidade: 5, vinculos: [{ vinculo: 'Efetivo', quantidade: 5 }] }],
    })
  })

  it('é null quando não há nada além da cota (ano sem mandato volta zerado)', () => {
    expect(lerRecursos(api({ fora: 0, equipe: 0, cota: 0 }))).toBeNull()
    expect(lerRecursos({ data: [] })).toBeNull()
  })

  it('recusa formato inesperado', () => {
    expect(() => lerRecursos({ erro: true })).toThrow('formato inesperado')
    expect(() => lerRecursos({ data: [{ cotas: {} }] })).toThrow('formato inesperado')
  })
})

describe('gerarRecursos', () => {
  const primeiro = async () => (await gerar({ 1: api({ moradia: 'Utilizou' }), 2: api() })).snapshot

  it('não apaga quem a API deixou de responder (404) nem quem não foi consultado', async () => {
    const anterior = await primeiro()
    const { snapshot, semResposta } = await gerar({ 1: null }, anterior)
    expect(snapshot.senadores).toEqual(anterior.senadores)
    expect(semResposta).toBe(1)
  })

  it('não troca dado por resposta zerada, nem equipe registrada por equipe vazia', async () => {
    const anterior = await primeiro()
    const { snapshot } = await gerar({ 1: api({ fora: 0, equipe: 0 }), 2: api({ fora: 300, equipe: 0 }) }, anterior)
    expect(snapshot.senadores['1']).toEqual(anterior.senadores['1'])
    expect(snapshot.senadores['2']).toMatchObject({ totalForaDaCota: 300, equipe: anterior.senadores['2'].equipe })
  })

  it('mantém o benefício já utilizado no ano', async () => {
    const { snapshot } = await gerar({ 1: api({ fora: 200 }) }, await primeiro())
    expect(snapshot.senadores['1']).toMatchObject({ auxilioMoradia: true, totalForaDaCota: 200 })
  })

  it('data cada senador pela última vez em que a API trouxe dado dele', async () => {
    const anterior = await primeiro()
    anterior.senadores['1'].atualizadoEm = '2026-12-01T00:00:00.000Z'
    anterior.senadores['2'].atualizadoEm = '2026-12-01T00:00:00.000Z'
    const { snapshot } = await gerar({ 1: null, 2: api() }, anterior)
    expect(snapshot.senadores['1'].atualizadoEm).toBe('2026-12-01T00:00:00.000Z')
    expect(snapshot.senadores['2'].atualizadoEm).toBe('2027-01-05T12:00:00.000Z')
  })

  it('a falha de um senador não descarta os demais', async () => {
    const anterior = await primeiro()
    const { snapshot, falhas } = await gerar({ 1: new Error('HTTP 500'), 2: api({ fora: 300 }) }, anterior)
    expect(falhas).toEqual([1])
    expect(snapshot.senadores['1']).toEqual(anterior.senadores['1'])
    expect(snapshot.senadores['2'].totalForaDaCota).toBe(300)
  })

  it('rejeita quando ninguém em exercício responde', async () => {
    await expect(gerar({ 1: null, 2: null }, undefined, [1, 2])).rejects.toThrow('nenhum senador em exercício')
  })
})
