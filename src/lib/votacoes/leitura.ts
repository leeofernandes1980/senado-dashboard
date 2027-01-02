import { buscarArquivo, buscarIndiceDeAnos } from '@/lib/ceaps/leitura'
import type { SnapshotVotacoes, Votacao } from './snapshot'

export async function buscarVotacoes(ano: number, fetcher: typeof fetch = fetch): Promise<SnapshotVotacoes | null> {
  const s = (await buscarArquivo(`votacoes-${ano}.json`, fetcher)) as Partial<SnapshotVotacoes> | null
  return s?.versao === 1 && s.ano === ano && Array.isArray(s.votacoes) ? (s as SnapshotVotacoes) : null
}

/** Anos com votações publicadas (índice próprio, independente do da CEAPS). */
export const buscarAnosVotacoes = (fetcher: typeof fetch = fetch) => buscarIndiceDeAnos('votacoes-index.json', fetcher)

const ROTULOS: Record<string, string> = {
  Sim: 'Sim',
  'Não': 'Não',
  'Abstenção': 'Abstenção',
  Votou: 'Votou (voto secreto)',
  'Presidente (art. 51 RISF)': 'Presidiu a sessão',
  'P-NRV': 'Presente, sem registrar voto',
  'P-OD': 'Presente, em obstrução',
  AP: 'Atividade parlamentar',
  MIS: 'Missão oficial',
  LS: 'Licença saúde',
  LP: 'Licença particular',
  LG: 'Licença à gestante',
  LAP: 'Licença paternidade ou adotante',
  NCom: 'Não compareceu',
}
/** Sigla sem descrição conhecida aparece como veio. */
export const rotuloVoto = (sigla: string) => ROTULOS[sigla] ?? sigla

export const rotuloResultado = (r: string | null) => (r === 'A' ? 'Aprovada' : r === 'R' ? 'Rejeitada' : 'Não informado')

const ORDEM = ['Sim', 'Não', 'Abstenção', 'Votou']
/** Agrupa por voto: primeiro os votos dados, depois ausências e licenças. */
export function agruparVotos(v: Votacao): [string, Votacao['votos']][] {
  const grupos = new Map<string, Votacao['votos']>()
  for (const voto of v.votos) grupos.set(voto[1], [...(grupos.get(voto[1]) ?? []), voto])
  const posicao = (s: string) => (ORDEM.includes(s) ? ORDEM.indexOf(s) : ORDEM.length)
  return [...grupos].sort(([a], [b]) => posicao(a) - posicao(b) || rotuloVoto(a).localeCompare(rotuloVoto(b), 'pt-BR'))
}

/** As votações em que o senador aparece, com o voto dele e a contagem por tipo de voto. */
export function votosDoSenador(s: SnapshotVotacoes, id: number) {
  const linhas = s.votacoes.flatMap((v) => {
    const voto = v.votos.find((x) => x[0] === id)
    return voto ? [{ votacao: v, voto: voto[1] }] : []
  })
  const contagem = new Map<string, number>()
  for (const l of linhas) contagem.set(l.voto, (contagem.get(l.voto) ?? 0) + 1)
  return { linhas, contagem: [...contagem].sort(([, a], [, b]) => b - a) }
}
