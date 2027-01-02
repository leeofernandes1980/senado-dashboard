/**
 * Recursos utilizados por senador além da CEAPS, a partir de
 * /senadores/{codigo}/recursos-utilizados?ano={ano}. A API responde 404 para quem saiu do
 * exercício: o que já foi gravado nunca é apagado.
 *
 * A cota que a API devolve não é guardada: ela omite lançamentos sem tipo de despesa.
 */
import { mapearComConcorrencia } from '../ceaps/concorrencia'

export interface RecursosSenador {
  /** Só os itens com valor. */
  foraDaCota: { recurso: string; valor: number }[]
  totalForaDaCota: number
  auxilioMoradia: boolean
  imovelFuncional: boolean
  /** Quantidades, sem nomes. */
  equipe: { local: string; quantidade: number; vinculos: { vinculo: string; quantidade: number }[] }[]
  /** Última vez em que a API trouxe dado do senador; ausente nos arquivos da primeira carga. */
  atualizadoEm?: string
}

export interface RecursosAno {
  versao: 1
  ano: number
  geradoEm: string
  senadores: Record<string, RecursosSenador>
}

interface RecursosApi {
  cotas: { totalValor: number }
  gastosNaoInclusos: { despesas: { recurso: string; valor: number }[]; totalValor: number }
  beneficios: { beneficio: string; utilizacao: string }[]
  pessoal: RecursosSenador['equipe']
}

/** `null` quando não há nada a guardar: num ano sem mandato a API devolve tudo zerado. */
export function lerRecursos(json: unknown): RecursosSenador | null {
  const data = (json as { data?: unknown } | null)?.data
  if (Array.isArray(data) && data.length === 0) return null
  const d = (Array.isArray(data) ? data[0] : undefined) as Partial<RecursosApi> | undefined
  const fora = d?.gastosNaoInclusos
  if (!Array.isArray(fora?.despesas) || !Number.isFinite(fora.totalValor) || !Array.isArray(d?.beneficios) || !Array.isArray(d.pessoal)) {
    throw new Error('recursos em formato inesperado')
  }
  const usou = (nome: string) => d.beneficios!.some((b) => b.beneficio === nome && b.utilizacao === 'Utilizou')
  const recursos: RecursosSenador = {
    foraDaCota: fora.despesas.filter((x) => x.valor !== 0).map(({ recurso, valor }) => ({ recurso, valor })),
    totalForaDaCota: fora.totalValor,
    auxilioMoradia: usou('Auxílio-Moradia'),
    imovelFuncional: usou('Imóvel Funcional'),
    equipe: d.pessoal.map(({ local, quantidade, vinculos }) => ({
      local,
      quantidade,
      vinculos: vinculos.map(({ vinculo, quantidade }) => ({ vinculo, quantidade })),
    })),
  }
  const vazio =
    !recursos.foraDaCota.length && !recursos.equipe.length && !recursos.auxilioMoradia && !recursos.imovelFuncional
  return vazio ? null : recursos
}

/** O que já estava gravado só é trocado por dado, nunca por ausência de dado. */
function mesclar(antes: RecursosSenador | undefined, novo: RecursosSenador): RecursosSenador {
  if (!antes) return novo
  const manterGastos = novo.foraDaCota.length === 0
  return {
    foraDaCota: manterGastos ? antes.foraDaCota : novo.foraDaCota,
    totalForaDaCota: manterGastos ? antes.totalForaDaCota : novo.totalForaDaCota,
    // Benefício usado no ano não deixa de ter sido usado
    auxilioMoradia: antes.auxilioMoradia || novo.auxilioMoradia,
    imovelFuncional: antes.imovelFuncional || novo.imovelFuncional,
    equipe: novo.equipe.length ? novo.equipe : antes.equipe,
  }
}

export interface OpcoesRecursos {
  ids: number[]
  /** Quem está em exercício hoje: se nenhum responder, a API está com problema. */
  emExercicio: number[]
  anterior?: RecursosAno
  /** `null` quando a API responde 404. */
  buscar: (id: number, ano: number) => Promise<unknown>
  concorrencia?: number
  agora?: () => Date
}

export async function gerarRecursos(ano: number, opcoes: OpcoesRecursos) {
  const { ids, emExercicio, anterior, buscar, concorrencia = 4, agora = () => new Date() } = opcoes
  const senadores: RecursosAno['senadores'] = { ...anterior?.senadores }
  const falhas: number[] = []
  const responderam = new Set<number>()
  let semResposta = 0

  await mapearComConcorrencia(ids, concorrencia, async (id) => {
    try {
      const json = await buscar(id, ano)
      if (json === null) {
        semResposta++
        return
      }
      const novo = lerRecursos(json)
      responderam.add(id)
      if (novo) senadores[id] = { ...mesclar(senadores[id], novo), atualizadoEm: agora().toISOString() }
    } catch {
      // Um senador que falha não descarta os demais; o que havia dele continua
      falhas.push(id)
    }
  })

  if (emExercicio.length && !emExercicio.some((id) => responderam.has(id))) {
    throw new Error(`recursos de ${ano}: nenhum senador em exercício respondeu`)
  }
  const snapshot: RecursosAno = { versao: 1, ano, geradoEm: agora().toISOString(), senadores }
  return { snapshot, semResposta, falhas }
}
