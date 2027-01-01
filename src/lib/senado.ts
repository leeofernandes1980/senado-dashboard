/** Cadastro ao vivo da API legislativa: senadores em exercício e mandatos. */
import { comRepeticao, ErroHttp, lerRetryAfter } from './ceaps/repeticao'
import { API_LEGIS } from './ceaps/snapshot'

const lista = <T>(x: T | T[] | undefined): T[] => (Array.isArray(x) ? x : x ? [x] : [])

async function buscar(caminho: string): Promise<unknown> {
  return comRepeticao(
    async () => {
      const res = await fetch(`${API_LEGIS}${caminho}`, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(8_000),
        next: { revalidate: 86_400 },
      })
      if (!res.ok) throw new ErroHttp(res.status, lerRetryAfter(res.headers.get('retry-after')))
      return res.json()
    },
    { tentativas: 2 }
  )
}

export interface SenadorEmExercicio {
  id: number
  nome: string
  partido: string | null
  uf: string
  foto: string
}

export const fotoSenador = (id: number) => `https://www.senado.leg.br/senadores/img/fotos-oficiais/senador${id}.jpg`

interface Identificacao {
  CodigoParlamentar: string
  NomeParlamentar: string
  SiglaPartidoParlamentar?: string
  UfParlamentar?: string
}

export function lerEmExercicio(json: unknown): SenadorEmExercicio[] {
  const j = json as {
    ListaParlamentarEmExercicio?: {
      Parlamentares?: { Parlamentar?: { IdentificacaoParlamentar: Identificacao }[] }
    }
  }
  const senadores = lista(j.ListaParlamentarEmExercicio?.Parlamentares?.Parlamentar).map(
    ({ IdentificacaoParlamentar: i }) => ({
      id: Number(i.CodigoParlamentar),
      nome: i.NomeParlamentar,
      partido: i.SiglaPartidoParlamentar ?? null,
      uf: i.UfParlamentar ?? '',
      foto: fotoSenador(Number(i.CodigoParlamentar)),
    })
  )
  if (senadores.length === 0) throw new Error('lista de senadores em exercício vazia')
  return senadores.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** `null` se a API não responder como esperado. */
export async function buscarEmExercicio(): Promise<SenadorEmExercicio[] | null> {
  try {
    return lerEmExercicio(await buscar('/senador/lista/atual'))
  } catch {
    return null
  }
}

export interface Mandato {
  uf: string
  participacao: string
  inicio: string
  fim: string
  exercicios: { inicio: string; fim: string | null; motivo: string | null }[]
}

export interface Perfil {
  mandatos: Mandato[]
  partidos: { sigla: string; nome: string; inicio: string; fim: string | null }[]
}

interface Periodo {
  DataInicio: string
  DataFim: string
}
interface MandatoApi {
  UfParlamentar: string
  DescricaoParticipacao: string
  PrimeiraLegislaturaDoMandato: Periodo
  SegundaLegislaturaDoMandato?: Periodo
  Exercicios?: { Exercicio?: unknown }
  Partidos?: { Partido?: unknown }
}

export function lerPerfil(json: unknown): Perfil {
  const j = json as { MandatoParlamentar?: { Parlamentar?: { Mandatos?: { Mandato?: MandatoApi | MandatoApi[] } } } }
  const api = lista(j.MandatoParlamentar?.Parlamentar?.Mandatos?.Mandato)
  const mandatos = api
    .map((m) => ({
      uf: m.UfParlamentar,
      participacao: m.DescricaoParticipacao,
      inicio: m.PrimeiraLegislaturaDoMandato.DataInicio,
      fim: (m.SegundaLegislaturaDoMandato ?? m.PrimeiraLegislaturaDoMandato).DataFim,
      exercicios: lista(
        m.Exercicios?.Exercicio as { DataInicio: string; DataFim?: string; DescricaoCausaAfastamento?: string }[]
      )
        .map((e) => ({ inicio: e.DataInicio, fim: e.DataFim ?? null, motivo: e.DescricaoCausaAfastamento ?? null }))
        .sort((a, b) => b.inicio.localeCompare(a.inicio)),
    }))
    .sort((a, b) => b.inicio.localeCompare(a.inicio))
  // A API repete o histórico de partidos em cada mandato
  const partidos = new Map<string, Perfil['partidos'][number]>()
  for (const m of api) {
    for (const p of lista(
      m.Partidos?.Partido as { Sigla: string; Nome: string; DataFiliacao: string; DataDesfiliacao?: string }[]
    )) {
      partidos.set(`${p.Sigla}|${p.DataFiliacao}`, {
        sigla: p.Sigla,
        nome: p.Nome,
        inicio: p.DataFiliacao,
        fim: p.DataDesfiliacao ?? null,
      })
    }
  }
  return { mandatos, partidos: [...partidos.values()].sort((a, b) => b.inicio.localeCompare(a.inicio)) }
}

/** `null` se a API não responder. */
export async function buscarPerfil(id: number): Promise<Perfil | null> {
  try {
    return lerPerfil(await buscar(`/senador/${id}/mandatos`))
  } catch {
    return null
  }
}
