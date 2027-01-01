/**
 * Detalhe por senador: despesas por mês e por fornecedor. Não guarda CPF, `detalhamento`
 * (traz nomes e matrículas de passageiros) nem número de documento.
 */
import type { DespesaCeaps, SnapshotCeaps } from './snapshot'

export interface Fornecedor {
  nome: string
  /** Só de empresa; `null` para pessoa física. */
  cnpj: string | null
  total: number
  lancamentos: number
}

export interface DetalheSenador {
  /** 12 posições, de janeiro a dezembro (competência). */
  porMes: number[]
  fornecedores: Fornecedor[]
}

export interface DetalheCeaps {
  versao: 1
  ano: number
  geradoEm: string
  senadores: Record<string, DetalheSenador>
}

const CNPJ = /^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/
// CPF com ou sem pontuação, inclusive mascarado (***). Nomes de MEI costumam trazê-lo
const CPF = /(?<![\d*])(?:\d|\*){3}[.\s]?(?:\d|\*){3}[.\s]?(?:\d|\*){3}[-\s]?(?:\d|\*){2}(?![\d*])/g

// Sequência solta de 9 a 11 dígitos: CPF digitado sem os zeros à esquerda (CNPJ tem 14)
const NUMERO_DE_CPF = /(?<!\d)\d{9,11}(?!\d)/g

export function nomeSemCpf(nome: string | null | undefined): string {
  const limpo = (nome ?? '').replace(CPF, '').replace(NUMERO_DE_CPF, '').replace(/\s+/g, ' ').replace(/[\s\-–]+$/, '').trim()
  return limpo || 'Não informado'
}

export const cnpjDeEmpresa = (v: string | null | undefined) => (v && CNPJ.test(v) ? v : null)
/** Empresa é identificada pelo CNPJ; pessoa física, pelo nome. */
export const chaveFornecedor = (f: { cnpj: string | null; nome?: string; fornecedor?: string }) =>
  f.cnpj ?? f.nome ?? f.fornecedor ?? ''

export function gerarDetalhe(snapshot: SnapshotCeaps, despesas: DespesaCeaps[]): DetalheCeaps {
  const porSenador = new Map<number, { meses: number[]; fornecedores: Map<string, Fornecedor> }>()
  for (const d of despesas) {
    let s = porSenador.get(d.codSenador)
    if (!s) porSenador.set(d.codSenador, (s = { meses: Array(12).fill(0), fornecedores: new Map() }))
    const centavos = Math.round(d.valorReembolsado * 100)
    if (!Number.isInteger(d.mes) || d.mes < 1 || d.mes > 12) throw new Error(`mês inválido: ${d.mes}`)
    s.meses[d.mes - 1] += centavos
    const cnpj = cnpjDeEmpresa(d.cpfCnpj)
    const nome = nomeSemCpf(d.fornecedor)
    const chave = chaveFornecedor({ cnpj, nome })
    const f = s.fornecedores.get(chave)
    if (f) {
      f.total += centavos
      f.lancamentos++
    } else s.fornecedores.set(chave, { nome, cnpj, total: centavos, lancamentos: 1 })
  }
  return {
    versao: 1,
    ano: snapshot.ano,
    geradoEm: snapshot.geradoEm,
    senadores: Object.fromEntries(
      [...porSenador].map(([id, s]) => [
        id,
        {
          porMes: s.meses.map((c) => c / 100),
          fornecedores: [...s.fornecedores.values()]
            .map((f) => ({ ...f, total: f.total / 100 }))
            .sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR')),
        },
      ])
    ),
  }
}
