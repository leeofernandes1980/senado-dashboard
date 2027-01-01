/** Busca de matérias ao vivo na API legislativa (`/processo`), que filtra no servidor mas não pagina. */
import { comRepeticao, ErroHttp, lerRetryAfter } from '../ceaps/repeticao'
import { API_LEGIS } from '../ceaps/snapshot'
import { PRIMEIRO_ANO } from '../materias/materias'

export const TIPOS: [string, string][] = [
  ['PL', 'Projeto de Lei'],
  ['PEC', 'Proposta de Emenda à Constituição'],
  ['PLP', 'Projeto de Lei Complementar'],
  ['PDL', 'Projeto de Decreto Legislativo'],
  ['PRS', 'Projeto de Resolução do Senado'],
  ['MPV', 'Medida Provisória'],
  ['PLN', 'Projeto de Lei do Congresso'],
  ['VET', 'Veto'],
  ['REQ', 'Requerimento de comissão'],
  ['RQS', 'Requerimento do Senado'],
  ['INS', 'Indicação'],
  ['MSF', 'Mensagem ao Senado'],
  ['PET', 'Petição'],
  ['SUG', 'Sugestão legislativa'],
]
export const TODOS = 'todos'
export const POR_PAGINA = 20
const TAMANHO_MAXIMO = 100

export interface Referencia {
  sigla: string
  numero: number
  ano: number
}

/** Reconhece "PL 2338/2023", "pec nº 1/2025". */
export function lerReferencia(texto: string): Referencia | null {
  const m = texto.trim().match(/^([A-Za-z][A-Za-z.]{1,5})\s*(?:n[º°.]?\s*)?(\d{1,6})\s*\/\s*(\d{4})$/)
  return m ? { sigla: m[1].toUpperCase(), numero: Number(m[2]), ano: Number(m[3]) } : null
}

export interface Filtros {
  /** Sigla da lista ou `TODOS`. */
  tipo: string
  /** `null` se não foi pedido. */
  ano: number | null
  tema: string
  autor: string
  pagina: number
  referencia: Referencia | null
}

type Parametros = { [chave: string]: string | string[] | undefined }

/** Valida o que veio do endereço; valor desconhecido cai no padrão. */
export function lerFiltros(p: Parametros, anoAtual: number): Filtros {
  const texto = (v: string | string[] | undefined) => (typeof v === 'string' ? v.trim().slice(0, TAMANHO_MAXIMO) : '')
  const tipo = texto(p.tipo)
  const ano = Number(texto(p.ano))
  const pagina = Number(texto(p.pagina))
  const tema = texto(p.tema)
  return {
    tipo: tipo === TODOS || TIPOS.some(([s]) => s === tipo) ? tipo : 'PL',
    ano: Number.isInteger(ano) && ano >= PRIMEIRO_ANO && ano <= anoAtual ? ano : null,
    tema,
    autor: texto(p.autor),
    pagina: Number.isInteger(pagina) && pagina > 0 ? pagina : 1,
    referencia: lerReferencia(tema),
  }
}

/** Parâmetros da API. Uma referência exata ignora os outros filtros. */
export function consulta(f: Filtros, ano: number): URLSearchParams {
  const r = f.referencia
  if (r) return new URLSearchParams({ sigla: r.sigla, numero: String(r.numero), ano: String(r.ano) })
  const q = new URLSearchParams({ ano: String(ano) })
  if (f.tipo !== TODOS) q.set('sigla', f.tipo)
  if (f.tema) q.set('termo', f.tema)
  if (f.autor) q.set('autor', f.autor)
  return q
}

export interface Proposicao {
  id: number
  codigo: number | null
  identificacao: string
  apelido: string | null
  ementa: string
  autoria: string
  data: string | null
  situacao: string | null
  documento: string | null
}

interface ProcessoApi {
  id: number
  codigoMateria?: number
  identificacao: string
  apelido?: string
  ementa?: string
  autoria?: string
  dataApresentacao?: string
  situacaoAtual?: string
  urlDocumento?: string
}

export function lerProposicoes(json: unknown): Proposicao[] {
  if (!Array.isArray(json)) throw new Error('resposta de matérias inesperada')
  return (json as ProcessoApi[])
    .map((p) => ({
      id: p.id,
      codigo: p.codigoMateria ?? null,
      identificacao: p.identificacao,
      apelido: p.apelido ?? null,
      ementa: p.ementa ?? '',
      autoria: p.autoria ?? '',
      data: p.dataApresentacao ?? null,
      situacao: p.situacaoAtual ?? null,
      documento: p.urlDocumento?.startsWith('https://') ? p.urlDocumento : null,
    }))
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || b.id - a.id)
}

/** "Fulano (PT/RS) e mais 2": listas de PEC têm dezenas de nomes. */
export function resumirAutoria(autoria: string): string {
  const autores = autoria.split(/,\s*/)
  return autores.length > 2 ? `${autores[0]} e mais ${autores.length - 1}` : autores.join(', ')
}

export function paginar<T>(itens: T[], pagina: number) {
  const paginas = Math.max(1, Math.ceil(itens.length / POR_PAGINA))
  const atual = Math.min(pagina, paginas)
  return { atual, paginas, itens: itens.slice((atual - 1) * POR_PAGINA, atual * POR_PAGINA) }
}

/** `null` se a API não responder como esperado. */
export async function buscarProposicoes(q: URLSearchParams): Promise<Proposicao[] | null> {
  // Um ano inteiro sem filtro passa dos 2 MB que o cache do Next aceita
  const grande = !['sigla', 'termo', 'autor'].some((c) => q.has(c))
  try {
    const json = await comRepeticao(
      async () => {
        const res = await fetch(`${API_LEGIS}/processo?${q}`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(12_000),
          ...(grande ? { cache: 'no-store' as const } : { next: { revalidate: 3_600 } }),
        })
        if (!res.ok) throw new ErroHttp(res.status, lerRetryAfter(res.headers.get('retry-after')))
        return res.json()
      },
      { tentativas: 2 }
    )
    return lerProposicoes(json)
  } catch {
    return null
  }
}
