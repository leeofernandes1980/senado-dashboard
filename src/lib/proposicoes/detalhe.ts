/** Registro detalhado de uma matéria (`/processo/{id}`) e as votações dela em plenário. */
import { comRepeticao, ErroHttp, lerRetryAfter } from '../ceaps/repeticao'
import { API_LEGIS } from '../ceaps/snapshot'

export interface Autor {
  nome: string
  partido: string | null
  uf: string | null
  /** Código do senador, quando o autor é um; senão `null`. */
  senador: number | null
}

export interface Detalhe {
  id: number
  codigo: number | null
  identificacao: string
  apelido: string | null
  ementa: string
  data: string | null
  situacao: string | null
  tramitando: boolean | null
  decisao: { data: string | null; texto: string; destino: string | null } | null
  norma: string | null
  documento: string | null
  assuntos: string[]
  palavrasChave: string[]
  autores: Autor[]
  /** Da mais recente para a mais antiga. */
  tramitacao: { id: number; data: string; local: string | null; descricao: string }[]
}

interface DetalheApi {
  id: number
  codigoMateria?: number
  identificacao: string
  apelido?: string
  tramitando?: string
  situacaoAtual?: string
  conteudo?: { ementa?: string }
  documento?: { dataApresentacao?: string; indexacao?: string; url?: string }
  deliberacao?: { data?: string; tipoDeliberacao?: string; destino?: string }
  normaGerada?: { descricao?: string }
  classificacoes?: { descricao?: string }[]
  autoriaIniciativa?: {
    autor: string
    ordem?: number
    siglaTipo?: string
    siglaCargo?: string
    siglaPartido?: string
    uf?: string
    codigoParlamentar?: number
  }[]
  autuacoes?: {
    informesLegislativos?: {
      id: number
      data: string
      descricao?: string
      colegiado?: { sigla?: string }
      enteAdministrativo?: { sigla?: string }
    }[]
  }[]
}

export function lerDetalhe(json: unknown): Detalhe {
  const p = json as DetalheApi
  if (!Number.isInteger(p?.id) || typeof p.identificacao !== 'string') throw new Error('detalhe de matéria inesperado')
  return {
    id: p.id,
    codigo: p.codigoMateria ?? null,
    identificacao: p.identificacao,
    apelido: p.apelido ?? null,
    ementa: p.conteudo?.ementa ?? '',
    data: p.documento?.dataApresentacao ?? null,
    situacao: p.situacaoAtual ?? null,
    tramitando: p.tramitando === 'Sim' ? true : p.tramitando === 'Não' ? false : null,
    decisao: p.deliberacao?.tipoDeliberacao
      ? { data: p.deliberacao.data ?? null, texto: p.deliberacao.tipoDeliberacao, destino: p.deliberacao.destino ?? null }
      : null,
    norma: p.normaGerada?.descricao ?? null,
    documento: p.documento?.url?.startsWith('https://') ? p.documento.url : null,
    assuntos: (p.classificacoes ?? []).flatMap((c) => c.descricao ?? []),
    palavrasChave: (p.documento?.indexacao ?? '')
      .split(',')
      .map((t) => t.replace(/\.\s*$/, '').trim())
      .filter(Boolean),
    autores: [...(p.autoriaIniciativa ?? [])]
      .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0))
      .map((a) => ({
        nome: a.autor,
        partido: a.siglaPartido ?? null,
        uf: a.uf ?? null,
        senador: a.siglaTipo === 'SENADOR' || a.siglaCargo === 'SENADOR' ? (a.codigoParlamentar ?? null) : null,
      })),
    tramitacao: (p.autuacoes ?? [])
      .flatMap((a) => a.informesLegislativos ?? [])
      .map((i) => ({
        id: i.id,
        data: i.data,
        local: i.colegiado?.sigla ?? i.enteAdministrativo?.sigla ?? null,
        descricao: i.descricao ?? '',
      }))
      .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id),
  }
}

export interface VotacaoDaMateria {
  id: number
  data: string
  descricao: string
  resultado: string | null
  secreta: boolean
}

export function lerVotacoesDaMateria(json: unknown): VotacaoDaMateria[] {
  if (!Array.isArray(json)) throw new Error('resposta de votações inesperada')
  return (
    json as {
      codigoSessaoVotacao: number
      dataSessao: string
      descricaoVotacao?: string
      resultadoVotacao?: string
      votacaoSecreta?: string
    }[]
  )
    .map((v) => ({
      id: v.codigoSessaoVotacao,
      data: v.dataSessao.slice(0, 10),
      descricao: v.descricaoVotacao ?? '',
      resultado: v.resultadoVotacao ?? null,
      secreta: v.votacaoSecreta === 'S',
    }))
    .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id)
}

async function buscar(caminho: string): Promise<unknown> {
  return comRepeticao(
    async () => {
      const res = await fetch(`${API_LEGIS}${caminho}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(12_000),
        next: { revalidate: 3_600 },
      })
      if (!res.ok) throw new ErroHttp(res.status, lerRetryAfter(res.headers.get('retry-after')))
      return res.json()
    },
    { tentativas: 2 }
  )
}

/** `'inexistente'` no 404 da API; `null` em outra falha. */
export async function buscarDetalheMateria(id: number): Promise<Detalhe | 'inexistente' | null> {
  try {
    return lerDetalhe(await buscar(`/processo/${id}`))
  } catch (erro) {
    return erro instanceof ErroHttp && erro.status === 404 ? 'inexistente' : null
  }
}

export async function buscarVotacoesDaMateria(id: number): Promise<VotacaoDaMateria[] | null> {
  try {
    return lerVotacoesDaMateria(await buscar(`/votacao?idProcesso=${id}`))
  } catch {
    return null
  }
}
