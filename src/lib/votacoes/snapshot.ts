/** Resumo anual das votações nominais do plenário, a partir de /dadosabertos/votacao. */

export interface Votacao {
  id: number
  data: string
  materia: string | null
  ementa: string | null
  descricao: string | null
  /** 'A' aprovada, 'R' rejeitada; `null` quando a API não informa. */
  resultado: string | null
  secreta: boolean
  sim: number | null
  nao: number | null
  abstencao: number | null
  /** [código do senador, sigla do voto, partido na época] */
  votos: [number, string, string | null][]
}

export interface SnapshotVotacoes {
  versao: 1
  ano: number
  geradoEm: string
  votacoes: Votacao[]
  /** código → [nome, UF] */
  senadores: Record<string, [string, string]>
}

interface VotacaoApi {
  codigoSessaoVotacao: number
  dataSessao: string
  identificacao?: string | null
  ementa?: string | null
  descricaoVotacao?: string | null
  resultadoVotacao?: string | null
  votacaoSecreta?: string
  totalVotosSim?: number | null
  totalVotosNao?: number | null
  totalVotosAbstencao?: number | null
  votos?:
    | {
        codigoParlamentar: number
        nomeParlamentar: string
        siglaPartidoParlamentar?: string | null
        siglaUFParlamentar?: string | null
        siglaVotoParlamentar: string
      }[]
    | null
}

export class VotacoesInvalidasError extends Error {
  constructor(ano: number, motivo: string) {
    super(`Votações de ${ano} rejeitadas: ${motivo}`)
    this.name = 'VotacoesInvalidasError'
  }
}

export function montarSnapshot(ano: number, resposta: unknown, agora = new Date()): SnapshotVotacoes {
  if (!Array.isArray(resposta)) throw new VotacoesInvalidasError(ano, 'a resposta não é uma lista')
  const senadores: SnapshotVotacoes['senadores'] = {}
  const ids = new Set<number>()
  const votacoes = (resposta as VotacaoApi[]).map((v): Votacao => {
    const data = v.dataSessao?.slice(0, 10)
    if (!Number.isInteger(v.codigoSessaoVotacao) || !data?.startsWith(`${ano}-`) || ids.has(v.codigoSessaoVotacao)) {
      throw new VotacoesInvalidasError(ano, 'votação em formato inesperado')
    }
    ids.add(v.codigoSessaoVotacao)
    const votos = (v.votos ?? []).map((p): [number, string, string | null] => {
      senadores[p.codigoParlamentar] = [p.nomeParlamentar, p.siglaUFParlamentar ?? '']
      return [p.codigoParlamentar, p.siglaVotoParlamentar, p.siglaPartidoParlamentar ?? null]
    })
    // A API só envia os totais das secretas; nas abertas eles são contados nos votos
    const contar = (sigla: string) => votos.filter((x) => x[1] === sigla).length
    const contado = v.votacaoSecreta !== 'S' && ['Sim', 'Não', 'Abstenção'].some((s) => contar(s) > 0)
    return {
      id: v.codigoSessaoVotacao,
      data,
      materia: v.identificacao ?? null,
      ementa: v.ementa ?? null,
      descricao: v.descricaoVotacao ?? null,
      resultado: v.resultadoVotacao ?? null,
      secreta: v.votacaoSecreta === 'S',
      sim: v.totalVotosSim ?? (contado ? contar('Sim') : null),
      nao: v.totalVotosNao ?? (contado ? contar('Não') : null),
      abstencao: v.totalVotosAbstencao ?? (contado ? contar('Abstenção') : null),
      votos,
    }
  })
  votacoes.sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id)
  return { versao: 1, ano, geradoEm: agora.toISOString(), votacoes, senadores }
}

/** Ano corrente sem votações e sem arquivo, até março, é o recesso e o início dos trabalhos. */
export function aindaSemVotacoes(
  s: SnapshotVotacoes,
  { anoAtual, mesAtual, existeAnterior }: { anoAtual: number; mesAtual: number; existeAnterior: boolean }
): boolean {
  return s.ano === anoAtual && mesAtual <= 3 && !existeAnterior && s.votacoes.length === 0
}

export function validarVotacoes(s: SnapshotVotacoes, anterior?: { votacoes: unknown[] }): void {
  if (s.votacoes.length === 0) throw new VotacoesInvalidasError(s.ano, 'nenhuma votação')
  if (anterior && s.votacoes.length < anterior.votacoes.length * 0.9) {
    throw new VotacoesInvalidasError(s.ano, 'menos votações que no arquivo anterior')
  }
}
