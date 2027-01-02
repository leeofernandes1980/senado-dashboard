import { describe, expect, it } from 'vitest'
import { lerCadastro, partidoNaData, type RespostaMandatos } from './cadastro'
import { comRepeticao, ErroHttp } from './repeticao'
import {
  aindaSemDados,
  anosDoGrupo,
  gerarSnapshot,
  validarSnapshot,
  type DespesaCeaps,
  type SnapshotCeaps,
} from './snapshot'

const despesa = (codSenador: number, valorReembolsado: number, extra: Partial<DespesaCeaps> = {}): DespesaCeaps => ({
  ano: 2025, mes: 1, codSenador, tipoDespesa: 'Passagens', cpfCnpj: '1', documento: 'A', data: '2025-01-10',
  detalhamento: null, valorReembolsado, ...extra,
})
const agora = () => new Date('2027-01-02T12:00:00Z')
const gerar = (despesas: unknown, ano = 2025, semCadastro: number[] = []) =>
  gerarSnapshot(ano, {
    agora,
    buscarDespesas: async () => despesas,
    buscarCadastro: async (id) =>
      semCadastro.includes(id) ? null : { nome: `Senador ${id}`, uf: 'AM', partido: 'AAA' },
  })

describe('partidoNaData', () => {
  it('não revive filiação já encerrada na data', () => {
    const encerrada = { sigla: 'AAA', inicio: '2020-01-01', fim: '2025-06-01' }
    expect(partidoNaData([encerrada], '2025-12-31')).toBeNull()
  })

  it('vale a filiação sem fim', () => {
    expect(partidoNaData([{ sigla: 'BBB', inicio: '2020-01-01' }], '2025-12-31')).toBe('BBB')
  })
})

describe('gerarSnapshot', () => {
  it('soma em centavos, desconta negativos e separa por tipo', async () => {
    const s = await gerar([
      despesa(1, 0.1),
      despesa(1, 0.2, { documento: 'B' }),
      despesa(2, 100, { tipoDespesa: 'Aluguel' }),
      despesa(2, -30, { documento: 'B' }),
    ])
    expect(s).toMatchObject({ total: 70.3, lancamentos: 4, negativos: 1, repetidos: 0 })
    expect(s.senadores.map((x) => [x.id, x.total, x.lancamentos])).toEqual([[2, 70, 2], [1, 0.3, 2]])
    expect(s.senadores[0].porTipo).toEqual({ Aluguel: 100, Passagens: -30 })
  })

  it('soma lançamento sem tipo de despesa como "Não informado"', async () => {
    const s = await gerar([despesa(1, 10, { tipoDespesa: null })])
    expect(s.senadores[0].porTipo).toEqual({ 'Não informado': 10 })
  })

  it('conta os repetidos, mas soma todos', async () => {
    const s = await gerar([despesa(1, 50), despesa(1, 50), despesa(1, 50)])
    expect(s).toMatchObject({ total: 150, repetidos: 2 })
  })

  it('falha com senador sem cadastro', async () => {
    await expect(gerar([despesa(9, 1)], 2025, [9])).rejects.toThrow('senador 9 sem cadastro')
  })

  it.each([
    ['resposta que não é lista', { erro: true }],
    ['valor em texto', [despesa(1, '10' as unknown as number)]],
    ['outro ano', [despesa(1, 10, { ano: 2024 })]],
  ])('falha com %s', async (_, resposta) => {
    await expect(gerar(resposta)).rejects.toThrow('CEAPS 2025 rejeitada')
  })

  it('usa o fim do ano, ou hoje no ano corrente, como data do partido e da UF', async () => {
    const datas: string[] = []
    const opcoes = (ano: number) => ({
      agora: () => new Date('2027-03-15T12:00:00Z'),
      buscarDespesas: async () => [despesa(1, 1, { ano })],
      buscarCadastro: async (_: number, data: string) => (datas.push(data), { nome: 'X', uf: 'AM', partido: null }),
    })
    await gerarSnapshot(2025, opcoes(2025))
    await gerarSnapshot(2027, opcoes(2027))
    expect(datas).toEqual(['2025-12-31', '2027-03-15'])
  })
})

describe('travas', () => {
  const snap = (ano: number, total: number, senadores = 81) =>
    ({ ano, total, lancamentos: total ? 1 : 0, senadores: Array(senadores).fill({}) }) as unknown as SnapshotCeaps

  it('rejeita soma zero, ano encerrado com poucos senadores e queda brusca', () => {
    expect(() => validarSnapshot(snap(2027, 0), 2027)).toThrow('soma do ano igual a zero')
    expect(() => validarSnapshot(snap(2025, 10, 74), 2027)).toThrow('só 74 senador')
    expect(() => validarSnapshot(snap(2025, 89), 2027, { total: 100 })).toThrow('caiu mais de 10%')
  })

  it('aceita o ano corrente com poucos senadores e uma queda pequena', () => {
    expect(() => validarSnapshot(snap(2027, 10, 3), 2027)).not.toThrow()
    expect(() => validarSnapshot(snap(2025, 90), 2027, { total: 100 })).not.toThrow()
  })

  it('só tolera ano sem dados no começo do ano corrente e sem snapshot anterior', () => {
    const base = { anoAtual: 2027, mesAtual: 2, existeAnterior: false }
    expect(aindaSemDados(snap(2027, 0), base)).toBe(true)
    expect(aindaSemDados(snap(2027, 0), { ...base, mesAtual: 3 })).toBe(false)
    expect(aindaSemDados(snap(2027, 0), { ...base, existeAnterior: true })).toBe(false)
    expect(aindaSemDados(snap(2026, 0), base)).toBe(false)
    expect(aindaSemDados(snap(2027, 5), base)).toBe(false)
  })

  it('grupos: diário é o atual e o anterior; mensal vai de 2019 até atual − 2', () => {
    expect(anosDoGrupo('diario', 2027)).toEqual([2027, 2026])
    expect(anosDoGrupo('mensal', 2022)).toEqual([2019, 2020])
  })
})

describe('cadastro', () => {
  const filiacoes = [
    { sigla: 'VELHO', inicio: '2018-10-07', fim: '2026-04-01' },
    { sigla: 'NOVO', inicio: '2026-04-02' },
  ]

  it('escolhe o partido da data e não presume quando não há filiação anterior', () => {
    expect(partidoNaData(filiacoes, '2025-12-31')).toBe('VELHO')
    expect(partidoNaData(filiacoes, '2026-12-31')).toBe('NOVO')
    expect(partidoNaData(filiacoes, '2017-12-31')).toBeNull()
  })

  it('aceita mandato e partido como objeto único e usa a UF do mandato da data', () => {
    const mandato = (uf: string, inicio: string, fim: string) => ({
      UfParlamentar: uf,
      PrimeiraLegislaturaDoMandato: { DataInicio: inicio, DataFim: fim },
      Partidos: { Partido: { Sigla: 'AAA', DataFiliacao: '2000-01-01' } },
    })
    const resposta = (Mandato: unknown) =>
      ({ MandatoParlamentar: { Parlamentar: { Nome: 'Fulana', Mandatos: { Mandato } } } }) as RespostaMandatos
    expect(lerCadastro(resposta(mandato('AM', '2019-02-01', '2023-01-31')), '2020-12-31')).toEqual({
      nome: 'Fulana', uf: 'AM', partido: 'AAA',
    })
    const dois = [mandato('AM', '2011-02-01', '2019-01-31'), mandato('PA', '2019-02-01', '2027-01-31')]
    expect(lerCadastro(resposta(dois), '2018-12-31')?.uf).toBe('AM')
    expect(lerCadastro({}, '2020-12-31')).toBeNull()
  })
})

describe('repetição', () => {
  it('repete em 429 e 503 e não repete em 404', async () => {
    const respostas = [new ErroHttp(429), new ErroHttp(503)]
    const dormir = async () => {}
    await expect(
      comRepeticao(async () => {
        const e = respostas.shift()
        if (e) throw e
        return 'ok'
      }, { dormir })
    ).resolves.toBe('ok')
    let chamadas = 0
    await expect(comRepeticao(async () => { chamadas++; throw new ErroHttp(404) }, { dormir })).rejects.toThrow('HTTP 404')
    expect(chamadas).toBe(1)
  })
})
