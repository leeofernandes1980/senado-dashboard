/** Lançamentos de um senador num ano, cada um com o documento publicado pelo Senado. */
import { nomeSemCpf, chaveFornecedor, cnpjDeEmpresa } from './detalhe'
import { TIPO_NAO_INFORMADO, type DespesaCeaps, type SnapshotCeaps } from './snapshot'

export interface Nota {
  id: number
  mes: number
  data: string | null
  fornecedor: string
  cnpj: string | null
  tipo: string
  valor: number
}

/** Sem `geradoEm`: o arquivo só muda quando os lançamentos mudam. */
export interface NotasSenador {
  versao: 1
  ano: number
  senador: number
  notas: Nota[]
}

export function gerarNotas(ano: number, despesas: DespesaCeaps[]): NotasSenador[] {
  const porSenador = new Map<number, Nota[]>()
  for (const d of despesas) {
    if (!Number.isInteger(d.id)) throw new Error('lançamento sem id')
    let notas = porSenador.get(d.codSenador)
    if (!notas) porSenador.set(d.codSenador, (notas = []))
    notas.push({
      id: d.id as number,
      mes: d.mes,
      data: d.data,
      fornecedor: nomeSemCpf(d.fornecedor),
      cnpj: cnpjDeEmpresa(d.cpfCnpj),
      tipo: d.tipoDespesa || TIPO_NAO_INFORMADO,
      valor: d.valorReembolsado,
    })
  }
  return [...porSenador].map(([senador, notas]) => ({
    versao: 1,
    ano,
    senador,
    notas: notas.sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || b.id - a.id),
  }))
}

/** Arquivos `notas-{ano}-{id}.json` do ano cujo senador não está mais no conjunto gerado. */
export function notasARetirar(arquivos: string[], ano: number, ids: Iterable<number>): string[] {
  const atuais = new Set([...ids].map((id) => `notas-${ano}-${id}.json`))
  const doAno = new RegExp(`^notas-${ano}-\\d+\\.json$`)
  return arquivos.filter((a) => doAno.test(a) && !atuais.has(a))
}

/**
 * O resumo do ano manda: um arquivo de notas antigo não vale para quem saiu dele. Quem está no
 * resumo tem arquivo gerado junto; se ele não veio, é falha da fonte.
 */
export function situacaoDasNotas(
  resumo: SnapshotCeaps | null,
  arquivo: NotasSenador | null,
  id: number
): { estado: 'indisponivel' } | { estado: 'sem-notas' } | { estado: 'ok'; arquivo: NotasSenador } {
  if (!resumo) return { estado: 'indisponivel' }
  if (!resumo.senadores.some((s) => s.id === id)) return { estado: 'sem-notas' }
  return arquivo ? { estado: 'ok', arquivo } : { estado: 'indisponivel' }
}

export function filtrarNotas(notas: Nota[], { mes, fornecedor }: { mes: number | null; fornecedor: string | null }) {
  return notas.filter((n) => (!mes || n.mes === mes) && (!fornecedor || chaveFornecedor(n) === fornecedor))
}

/*
 * Regra observada (não documentada pelo Senado): o documento no portal de transparência tem o
 * número `id − 2.000.000` do lançamento na API de dados abertos.
 */
const DESLOCAMENTO = 2_000_000

export function urlDocumento(id: number): string | null {
  if (!Number.isInteger(id) || id <= DESLOCAMENTO) return null
  return `https://www6g.senado.leg.br/transparencia/sen/download/ceaps/documento/${id - DESLOCAMENTO}`
}

/** `false` só quando o portal afirma que não há arquivo; na dúvida, deixa o navegador tentar. */
export async function temDocumento(url: string, fetcher: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetcher(url, { method: 'HEAD', signal: AbortSignal.timeout(8_000), cache: 'no-store' })
    return res.status !== 204 && res.status !== 404
  } catch {
    return true
  }
}
