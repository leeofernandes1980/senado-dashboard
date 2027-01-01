import { describe, expect, it } from 'vitest'
import { lerEmExercicio, lerPerfil } from '../senado'
import { gerarDetalhe, nomeSemCpf } from './detalhe'
import type { DespesaCeaps, SnapshotCeaps } from './snapshot'

const despesa = (valorReembolsado: number, extra: Partial<DespesaCeaps> = {}): DespesaCeaps => ({
  ano: 2026, mes: 1, codSenador: 1, tipoDespesa: 'Passagens', cpfCnpj: '11.222.333/0001-44', fornecedor: 'Empresa',
  documento: 'DOC-9', data: '2026-01-10', detalhamento: 'Passageiros: FULANA (Matrícula 123)', valorReembolsado, ...extra,
})
const snapshot = { ano: 2026, geradoEm: '2027-01-01T00:00:00Z' } as SnapshotCeaps

describe('detalhe por senador', () => {
  const detalhe = gerarDetalhe(snapshot, [
    despesa(0.1),
    despesa(0.2, { mes: 3 }),
    despesa(-0.05, { mes: 3 }),
    despesa(50, { cpfCnpj: '123.***.***-97', fornecedor: 'Maria Silva 12345678901' }),
  ])

  it('soma por mês e por fornecedor, fechando o total', () => {
    const s = detalhe.senadores['1']
    expect(s.porMes.slice(0, 3)).toEqual([50.1, 0, 0.15])
    expect(s.fornecedores).toEqual([
      { nome: 'Maria Silva', cnpj: null, total: 50, lancamentos: 1 },
      { nome: 'Empresa', cnpj: '11.222.333/0001-44', total: 0.25, lancamentos: 3 },
    ])
  })

  it('não guarda CPF, detalhamento nem documento', () => {
    const texto = JSON.stringify(detalhe)
    for (const proibido of ['12345678901', '***', 'FULANA', 'Matrícula', 'DOC-9']) expect(texto).not.toContain(proibido)
  })

  it('remove CPF do nome em vários formatos, sem mexer em CNPJ', () => {
    expect(nomeSemCpf('JOSE 123.456.789-01')).toBe('JOSE')
    expect(nomeSemCpf('123.***.***-97 ANA')).toBe('ANA')
    expect(nomeSemCpf('12.345.678 JOAO')).toBe('12.345.678 JOAO')
    expect(nomeSemCpf('Posto 12.345.678/0001-90')).toBe('Posto 12.345.678/0001-90')
    expect(nomeSemCpf('EVA SOUZA - 0123456789')).toBe('EVA SOUZA')
    expect(nomeSemCpf(null)).toBe('Não informado')
  })
})

describe('cadastro ao vivo', () => {
  it('ordena os senadores por nome e rejeita lista vazia', () => {
    const item = (c: string, n: string) => ({
      IdentificacaoParlamentar: { CodigoParlamentar: c, NomeParlamentar: n, UfParlamentar: 'AM' },
    })
    const json = (Parlamentar: unknown) => ({ ListaParlamentarEmExercicio: { Parlamentares: { Parlamentar } } })
    expect(lerEmExercicio(json([item('2', 'Zé'), item('1', 'Ana')])).map((s) => [s.id, s.partido])).toEqual([
      [1, null],
      [2, null],
    ])
    expect(() => lerEmExercicio(json(undefined))).toThrow('vazia')
  })

  it('lê mandatos e não repete o partido presente em dois mandatos', () => {
    const mandato = (inicio: string) => ({
      UfParlamentar: 'PE',
      DescricaoParticipacao: 'Titular',
      PrimeiraLegislaturaDoMandato: { DataInicio: inicio, DataFim: '2027-01-31' },
      Exercicios: { Exercicio: { DataInicio: inicio } },
      Partidos: { Partido: { Sigla: 'AAA', Nome: 'A', DataFiliacao: '2000-01-01' } },
    })
    const perfil = lerPerfil({
      MandatoParlamentar: { Parlamentar: { Mandatos: { Mandato: [mandato('2011-02-01'), mandato('2019-02-01')] } } },
    })
    expect(perfil.mandatos.map((m) => m.inicio)).toEqual(['2019-02-01', '2011-02-01'])
    expect(perfil.mandatos[0].exercicios).toEqual([{ inicio: '2019-02-01', fim: null, motivo: null }])
    expect(perfil.partidos).toHaveLength(1)
  })
})
