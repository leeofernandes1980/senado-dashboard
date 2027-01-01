/** Matérias de autoria do senador, consultadas ao vivo na API legislativa (`/processo`). */
import { comRepeticao, ErroHttp, lerRetryAfter } from '../ceaps/repeticao'
import { API_LEGIS } from '../ceaps/snapshot'

export const PRIMEIRO_ANO = 2019

/** `autor`: único; `primeiro`: encabeça a lista; `coautor`: assina com outros; `outro`: o texto cita só um órgão. */
export type Papel = 'autor' | 'primeiro' | 'coautor' | 'outro'

export interface Materia {
  id: number
  codigo: number | null
  identificacao: string
  sigla: string
  apelido: string | null
  ementa: string
  data: string | null
  situacao: string | null
  documento: string | null
  papel: Papel
  /** Primeiro nome da autoria, como veio da API. */
  primeiroAutor: string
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

const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/**
 * O texto de autoria da API às vezes vem incompleto: quem define que o senador é autor é o filtro por código.
 * O texto só serve para saber se ele encabeça a lista.
 */
export function papelDoSenador(autoria: string, nome: string): Papel {
  const limpo = autoria.replace(/\s+e outros\.?$/i, '')
  const temOutros = limpo !== autoria
  const autores = limpo.split(/,\s*/).map((a) => a.replace(/\s*\([^)]*\)\s*$/, ''))
  if (!/^(Senadora?|Líder|Deputad[oa])\s/.test(autores[0])) return 'outro'
  const primeiro = normalizar(autores[0])
  const alvo = normalizar(nome)
  // "Senador Fulano" ou "Líder do PARTIDO Fulano"
  const encabeca =
    primeiro === `senador ${alvo}` ||
    primeiro === `senadora ${alvo}` ||
    (primeiro.startsWith('lider ') && primeiro.endsWith(` ${alvo}`))
  if (!encabeca) return 'coautor'
  return autores.length === 1 && !temOutros ? 'autor' : 'primeiro'
}

export function lerMaterias(json: unknown, nome: string): Materia[] {
  if (!Array.isArray(json)) throw new Error('resposta de matérias inesperada')
  return (json as ProcessoApi[])
    .map((p) => ({
      id: p.id,
      codigo: p.codigoMateria ?? null,
      identificacao: p.identificacao,
      sigla: p.identificacao.split(' ')[0],
      apelido: p.apelido ?? null,
      ementa: p.ementa ?? '',
      data: p.dataApresentacao ?? null,
      situacao: p.situacaoAtual ?? null,
      documento: p.urlDocumento?.startsWith('https://') ? p.urlDocumento : null,
      papel: papelDoSenador(p.autoria ?? '', nome),
      primeiroAutor: (p.autoria ?? '').split(/,\s*/)[0],
    }))
    .sort((a, b) => (b.data ?? '').localeCompare(a.data ?? '') || b.id - a.id)
}

export const paginaDaMateria = (codigo: number) =>
  `https://www25.senado.leg.br/web/atividade/materias/-/materia/${codigo}`

/** Quantidade por sigla, da mais frequente para a menos. */
export function contarPorSigla(materias: Materia[]): [string, number][] {
  const contagem = new Map<string, number>()
  for (const m of materias) contagem.set(m.sigla, (contagem.get(m.sigla) ?? 0) + 1)
  return [...contagem].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
}

/** `null` se a API não responder como esperado. */
export async function buscarMaterias(id: number, ano: number, nome: string): Promise<Materia[] | null> {
  try {
    const json = await comRepeticao(
      async () => {
        const res = await fetch(`${API_LEGIS}/processo?codigoParlamentarAutor=${id}&ano=${ano}`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(10_000),
          next: { revalidate: 86_400 },
        })
        if (!res.ok) throw new ErroHttp(res.status, lerRetryAfter(res.headers.get('retry-after')))
        return res.json()
      },
      { tentativas: 2 }
    )
    return lerMaterias(json, nome)
  } catch {
    return null
  }
}
