import { buscarArquivo } from '@/lib/ceaps/leitura'
import type { RecursosAno, RecursosSenador } from './snapshot'

/** `null` se o arquivo não existir ou não puder ser lido. */
export async function buscarRecursos(ano: number, fetcher: typeof fetch = fetch): Promise<RecursosAno | null> {
  const r = (await buscarArquivo(`recursos-${ano}.json`, fetcher)) as Partial<RecursosAno> | null
  return r?.versao === 1 && r.ano === ano && r.senadores ? (r as RecursosAno) : null
}

export type SituacaoDosRecursos =
  | { estado: 'indisponivel' }
  | { estado: 'sem-dados' }
  | { estado: 'ok'; recursos: RecursosSenador }

export function situacaoDosRecursos(arquivo: RecursosAno | null, id: number): SituacaoDosRecursos {
  if (!arquivo) return { estado: 'indisponivel' }
  const recursos = arquivo.senadores[id]
  return recursos ? { estado: 'ok', recursos } : { estado: 'sem-dados' }
}
