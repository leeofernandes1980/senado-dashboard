import { describe, expect, it, vi } from 'vitest'
import { filtrarNotas, gerarNotas, notasARetirar, situacaoDasNotas, temDocumento, urlDocumento, type NotasSenador } from './notas'
import type { DespesaCeaps, SnapshotCeaps } from './snapshot'

const despesa = (id: number, extra: Partial<DespesaCeaps> = {}): DespesaCeaps => ({
  id, ano: 2026, mes: 5, codSenador: 1, tipoDespesa: 'Passagens', cpfCnpj: '11.222.333/0001-44', fornecedor: 'Empresa',
  documento: 'DOC-9', data: '2026-05-10', detalhamento: 'Passageiros: FULANA', valorReembolsado: 10, ...extra,
})

describe('notasARetirar', () => {
  it('retira só as notas do ano de quem não está no conjunto novo', () => {
    const arquivos = [
      'notas-2026-1.json', 'notas-2026-2.json', 'notas-2025-2.json', '2026.json', 'detalhe-2026.json',
      'votacoes-2026.json',
    ]
    expect(notasARetirar(arquivos, 2026, [1])).toEqual(['notas-2026-2.json'])
  })
})

describe('situacaoDasNotas', () => {
  const resumo = { senadores: [{ id: 1 }] } as SnapshotCeaps
  const arquivo: NotasSenador = { versao: 1, ano: 2026, senador: 1, notas: [] }

  it('mostra o arquivo de quem está no resumo do ano', () => {
    expect(situacaoDasNotas(resumo, arquivo, 1)).toEqual({ estado: 'ok', arquivo })
  })

  it('ignora o arquivo antigo de quem saiu do resumo', () => {
    expect(situacaoDasNotas(resumo, { ...arquivo, senador: 2 }, 2)).toEqual({ estado: 'sem-notas' })
  })

  it('sem o resumo, fica indisponível', () => {
    expect(situacaoDasNotas(null, arquivo, 1)).toEqual({ estado: 'indisponivel' })
  })

  it('arquivo que não carregou de quem está no resumo é indisponibilidade', () => {
    expect(situacaoDasNotas(resumo, null, 1)).toEqual({ estado: 'indisponivel' })
  })

  it('sem arquivo e fora do resumo, não há notas', () => {
    expect(situacaoDasNotas(resumo, null, 2)).toEqual({ estado: 'sem-notas' })
  })
})

describe('notas', () => {
  const [{ notas }] = gerarNotas(2026, [
    despesa(2000001),
    despesa(2000002, { data: '2026-06-01', mes: 6, cpfCnpj: '123.***.***-97', fornecedor: 'Ana 12345678901' }),
  ])

  it('ordena da mais recente à mais antiga, sem CPF nem detalhamento', () => {
    expect(notas.map((n) => [n.id, n.fornecedor, n.cnpj])).toEqual([
      [2000002, 'Ana', null],
      [2000001, 'Empresa', '11.222.333/0001-44'],
    ])
    for (const proibido of ['12345678901', 'FULANA', 'DOC-9']) expect(JSON.stringify(notas)).not.toContain(proibido)
  })

  it('filtra por mês e por fornecedor (CNPJ da empresa ou nome da pessoa)', () => {
    expect(filtrarNotas(notas, { mes: 6, fornecedor: null }).map((n) => n.id)).toEqual([2000002])
    expect(filtrarNotas(notas, { mes: null, fornecedor: '11.222.333/0001-44' }).map((n) => n.id)).toEqual([2000001])
    expect(filtrarNotas(notas, { mes: null, fornecedor: 'Ana' }).map((n) => n.id)).toEqual([2000002])
  })

  it('monta o endereço do documento e recusa id fora da regra', () => {
    expect(urlDocumento(2287529)).toMatch(/\/ceaps\/documento\/287529$/)
    for (const id of [2000000, 5, NaN, 2000001.5]) expect(urlDocumento(id)).toBeNull()
  })

  it('só afirma que não há arquivo quando o portal responde 204 ou 404', async () => {
    const com = (status: number) => vi.fn(async () => ({ status })) as unknown as typeof fetch
    expect(await temDocumento('u', com(200))).toBe(true)
    expect(await temDocumento('u', com(204))).toBe(false)
    expect(await temDocumento('u', com(404))).toBe(false)
    expect(await temDocumento('u', com(503))).toBe(true)
    expect(await temDocumento('u', vi.fn(async () => Promise.reject(new Error('rede'))) as never)).toBe(true)
  })
})
