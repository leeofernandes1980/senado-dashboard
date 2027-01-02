/** Nome, UF e partido de um senador numa data, a partir de /senador/{codigo}/mandatos. */

export interface Cadastro {
  nome: string
  uf: string
  /** `null` quando a API não registra filiação até a data: não se presume partido. */
  partido: string | null
}

export interface Filiacao {
  sigla: string
  inicio: string
  fim?: string
}

// A API do Senado devolve objeto solto quando a lista tem um item só
const lista = <T>(x: T | T[] | undefined): T[] => (Array.isArray(x) ? x : x ? [x] : [])

interface Legislatura {
  DataInicio: string
  DataFim: string
}
interface Mandato {
  UfParlamentar: string
  PrimeiraLegislaturaDoMandato: Legislatura
  SegundaLegislaturaDoMandato?: Legislatura
  Partidos?: { Partido?: PartidoApi | PartidoApi[] }
  Exercicios?: { Exercicio?: Exercicio | Exercicio[] }
}
interface Exercicio {
  DataInicio: string
  /** Ausente enquanto o exercício está em curso. */
  DataFim?: string
}
interface PartidoApi {
  Sigla: string
  DataFiliacao: string
  DataDesfiliacao?: string
}
export interface RespostaMandatos {
  MandatoParlamentar?: {
    Parlamentar?: { Nome?: string; Mandatos?: { Mandato?: Mandato | Mandato[] } }
  }
}

/**
 * Filiação vigente na data: a mais recente iniciada até ela e não encerrada antes. A API às
 * vezes omite a desfiliação; por isso vale a de início mais recente. `null` se todas as
 * iniciadas já estavam encerradas: partido encerrado não é revivido.
 */
export function partidoNaData(filiacoes: Filiacao[], data: string): string | null {
  const iniciadas = filiacoes.filter((f) => f.inicio <= data).sort((a, b) => b.inicio.localeCompare(a.inicio))
  return iniciadas.find((f) => !f.fim || f.fim >= data)?.sigla ?? null
}

/**
 * Dia em que se olha o partido: a própria data, se o senador estava em exercício nela; se o
 * último exercício acabou antes, a véspera do fim. A filiação costuma ser encerrada junto com
 * o exercício (falecimento, renúncia), no mesmo dia ou no anterior.
 */
function diaDoPartido(exercicios: Exercicio[], data: string): string {
  const iniciados = exercicios.filter((e) => e.DataInicio <= data)
  if (iniciados.length === 0 || iniciados.some((e) => !e.DataFim || e.DataFim >= data)) return data
  const fim = iniciados.map((e) => e.DataFim as string).sort().at(-1) as string
  const vespera = new Date(`${fim}T00:00:00Z`)
  vespera.setUTCDate(vespera.getUTCDate() - 1)
  return vespera.toISOString().slice(0, 10)
}

/** `null` se o senador não tiver cadastro com nome e mandato. */
export function lerCadastro(resposta: RespostaMandatos, data: string): Cadastro | null {
  const p = resposta.MandatoParlamentar?.Parlamentar
  const mandatos = lista(p?.Mandatos?.Mandato)
  if (!p?.Nome || mandatos.length === 0) return null
  const inicio = (m: Mandato) => m.PrimeiraLegislaturaDoMandato.DataInicio
  const fim = (m: Mandato) => (m.SegundaLegislaturaDoMandato ?? m.PrimeiraLegislaturaDoMandato).DataFim
  const maisRecentes = [...mandatos].sort((a, b) => inicio(b).localeCompare(inicio(a)))
  const mandato = maisRecentes.find((m) => inicio(m) <= data && data <= fim(m)) ?? maisRecentes[0]
  const filiacoes = mandatos.flatMap((m) =>
    lista(m.Partidos?.Partido).map((f) => ({ sigla: f.Sigla, inicio: f.DataFiliacao, fim: f.DataDesfiliacao }))
  )
  const exercicios = mandatos.flatMap((m) => lista(m.Exercicios?.Exercicio))
  const partido = partidoNaData(filiacoes, diaDoPartido(exercicios, data))
  return { nome: p.Nome, uf: mandato.UfParlamentar, partido }
}
