import type { DetalheCeaps, DetalheSenador } from './detalhe'
import type { NotasSenador } from './notas'
import type { SenadorSnapshot, SnapshotCeaps } from './snapshot'

/** Resumos gerados pelo workflow "Resumo anual da CEAPS" na branch `dados-ceaps`. */
export const URL_SNAPSHOTS = 'https://raw.githubusercontent.com/leeofernandes1980/senado-dashboard/dados-ceaps/ceaps'

/** `CEAPS_SNAPSHOTS_URL` permite apontar para outra origem (ex.: conferência local). */
const urlBase = () => process.env.CEAPS_SNAPSHOTS_URL || URL_SNAPSHOTS
const REVALIDAR_S = 3600

export async function buscarArquivo(arquivo: string, fetcher: typeof fetch): Promise<unknown> {
  try {
    const res = await fetcher(`${urlBase()}/${arquivo}`, { next: { revalidate: REVALIDAR_S } })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

/** Resumo do ano, ou `null` se não existir ou não puder ser lido. */
export async function buscarSnapshot(ano: number, fetcher: typeof fetch = fetch): Promise<SnapshotCeaps | null> {
  const s = (await buscarArquivo(`${ano}.json`, fetcher)) as Partial<SnapshotCeaps> | null
  return s?.versao === 1 && s.ano === ano && typeof s.geradoEm === 'string' && Array.isArray(s.senadores)
    ? (s as SnapshotCeaps)
    : null
}

/** Detalhe por senador do ano, ou `null` se ainda não tiver sido gerado. */
export async function buscarDetalhe(ano: number, fetcher: typeof fetch = fetch): Promise<DetalheCeaps | null> {
  const d = (await buscarArquivo(`detalhe-${ano}.json`, fetcher)) as Partial<DetalheCeaps> | null
  return d?.versao === 1 && d.ano === ano && d.senadores ? (d as DetalheCeaps) : null
}

/**
 * Resumo e detalhe têm cache próprio e podem ser de publicações diferentes: o detalhe só vale
 * se for da mesma geração do resumo exibido.
 */
export function detalheDoSenador(detalhe: DetalheCeaps | null, geradoEm: string, id: number): DetalheSenador | null {
  return detalhe?.geradoEm === geradoEm ? (detalhe.senadores[id] ?? null) : null
}

export async function buscarNotas(ano: number, id: number, fetcher: typeof fetch = fetch): Promise<NotasSenador | null> {
  const n = (await buscarArquivo(`notas-${ano}-${id}.json`, fetcher)) as Partial<NotasSenador> | null
  return n?.versao === 1 && n.ano === ano && n.senador === id && Array.isArray(n.notas) ? (n as NotasSenador) : null
}

/** Anos de um índice, do mais recente ao mais antigo; `null` se ele não puder ser lido. */
export async function buscarIndiceDeAnos(arquivo: string, fetcher: typeof fetch): Promise<number[] | null> {
  const json = (await buscarArquivo(arquivo, fetcher)) as { anos?: unknown } | null
  if (!Array.isArray(json?.anos) || !json.anos.every((a) => Number.isInteger(a))) return null
  return [...(json.anos as number[])].sort((a, b) => b - a)
}

/** Anos com resumo da CEAPS publicado. */
export const buscarAnosPublicados = (fetcher: typeof fetch = fetch) => buscarIndiceDeAnos('index.json', fetcher)

/**
 * Despesas de um senador nos anos do índice. `null` no índice ou num resumo é falha da fonte:
 * só dá para afirmar que não há despesas quando tudo carregou.
 */
export function situacaoDasDespesas(anos: number[] | null, resumos: (SnapshotCeaps | null)[], id: number) {
  const indiceFalhou = anos === null
  const anosComFalha = (anos ?? []).filter((_, i) => !resumos[i])
  const comDespesa = resumos.flatMap((r) => {
    const senador = r?.senadores.find((s) => s.id === id)
    return r && senador ? [{ ano: r.ano, geradoEm: r.geradoEm, senador }] : []
  })
  const semDespesas: 'indisponivel' | 'nao-ha' | null =
    comDespesa.length > 0 ? null : indiceFalhou || anosComFalha.length > 0 ? 'indisponivel' : 'nao-ha'
  return { indiceFalhou, anosComFalha, comDespesa, semDespesas }
}

export interface Filtros {
  uf: string | null
  partido: string | null
}

export const SEM_PARTIDO = 'Sem informação'

export interface LinhaRanking extends SenadorSnapshot {
  posicao: number
}

/** Filtra por UF e partido, mantendo a ordem do maior para o menor total. */
export function filtrar(senadores: SenadorSnapshot[], { uf, partido }: Filtros): LinhaRanking[] {
  return senadores
    .filter((s) => (!uf || s.uf === uf) && (!partido || (s.partido ?? SEM_PARTIDO) === partido))
    .map((s, i) => ({ ...s, posicao: i + 1 }))
}

export function opcoesDeFiltro(senadores: SenadorSnapshot[]) {
  const unicos = (valores: string[]) => [...new Set(valores)].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  return { ufs: unicos(senadores.map((s) => s.uf)), partidos: unicos(senadores.map((s) => s.partido ?? SEM_PARTIDO)) }
}

/** Anos recentes são gerados todo dia (aviso após 3 dias); os demais, uma vez por mês. */
export function desatualizado(s: SnapshotCeaps, anoAtual: number, agora: Date = new Date()): boolean {
  const dias = s.ano >= anoAtual - 1 ? 3 : 40
  return agora.getTime() - Date.parse(s.geradoEm) > dias * 86_400_000
}

export function formatarData(iso: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
  }).format(new Date(iso))
}

export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor)
}
