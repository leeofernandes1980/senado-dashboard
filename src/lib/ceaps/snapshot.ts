import type { Cadastro } from './cadastro'
import { mapearComConcorrencia } from './concorrencia'

/** Lançamento de /senadores/despesas_ceaps/{ano} (só os campos usados). */
export interface DespesaCeaps {
  /** Identifica o lançamento e o seu documento no portal. */
  id?: number
  ano: number
  mes: number
  codSenador: number
  /** A API manda `null` em parte dos lançamentos de 2023 em diante. */
  tipoDespesa: string | null
  cpfCnpj: string | null
  fornecedor?: string | null
  documento: string | null
  data: string | null
  detalhamento: string | null
  valorReembolsado: number
}

export interface SenadorSnapshot extends Cadastro {
  id: number
  foto: string
  /** Soma em reais, com o sinal que vem da API (negativos descontam). */
  total: number
  lancamentos: number
  porTipo: Record<string, number>
}

export interface SnapshotCeaps {
  versao: 1
  ano: number
  geradoEm: string
  fonte: string
  total: number
  lancamentos: number
  negativos: number
  /** Lançamentos com conteúdo igual ao de outro: contados e somados, não removidos. */
  repetidos: number
  senadores: SenadorSnapshot[]
}

export const FONTE = 'Dados Abertos Administrativos do Senado Federal — /senadores/despesas_ceaps/{ano}'
export const API_ADM = 'https://adm.senado.gov.br/adm-dadosabertos/api/v1'
export const API_LEGIS = 'https://legis.senado.leg.br/dadosabertos'

export class SnapshotInvalidoError extends Error {
  constructor(
    readonly ano: number,
    motivo: string
  ) {
    super(`CEAPS ${ano} rejeitada: ${motivo}`)
    this.name = 'SnapshotInvalidoError'
  }
}

export const TIPO_NAO_INFORMADO = 'Não informado'

const centavos = (v: number) => Math.round(v * 100)
const reais = (c: number) => c / 100

export interface OpcoesGeracao {
  buscarDespesas: (ano: number) => Promise<unknown>
  /** `null` quando o senador não tem cadastro. */
  buscarCadastro: (id: number, dataReferencia: string) => Promise<Cadastro | null>
  /** Sigla de cada senador em exercício hoje; usada só no ano corrente. */
  buscarPartidosAtuais?: () => Promise<Map<number, string | null>>
  concorrencia?: number
  agora?: () => Date
}

/** Confere o formato: uma mudança na API deve falhar, não virar soma errada. */
function conferir(ano: number, resposta: unknown): DespesaCeaps[] {
  if (!Array.isArray(resposta)) throw new SnapshotInvalidoError(ano, 'a resposta não é uma lista')
  for (const d of resposta as DespesaCeaps[]) {
    if (d.ano !== ano || !Number.isInteger(d.codSenador) || !Number.isFinite(d.valorReembolsado)) {
      throw new SnapshotInvalidoError(ano, 'lançamento em formato inesperado')
    }
  }
  return resposta as DespesaCeaps[]
}

export async function gerarSnapshot(ano: number, opcoes: OpcoesGeracao): Promise<SnapshotCeaps> {
  const { buscarDespesas, buscarCadastro, buscarPartidosAtuais, concorrencia = 4, agora = () => new Date() } = opcoes
  const despesas = conferir(ano, await buscarDespesas(ano))

  const porSenador = new Map<number, DespesaCeaps[]>()
  const vistos = new Set<string>()
  let repetidos = 0
  for (const d of despesas) {
    const chave = JSON.stringify([
      d.codSenador, d.mes, d.tipoDespesa, d.cpfCnpj, d.documento, d.data, d.detalhamento, d.valorReembolsado,
    ])
    if (vistos.has(chave)) repetidos++
    else vistos.add(chave)
    const grupo = porSenador.get(d.codSenador)
    if (grupo) grupo.push(d)
    else porSenador.set(d.codSenador, [d])
  }

  // Data de referência: fim do ano (ou hoje, no ano corrente), assim anos antigos não mudam.
  // Para quem já tinha deixado o exercício, `lerCadastro` olha o partido na saída
  const hoje = agora().toISOString().slice(0, 10)
  const referencia = hoje < `${ano}-12-31` ? hoje : `${ano}-12-31`

  const senadores = await mapearComConcorrencia([...porSenador], concorrencia, async ([id, lancamentos]) => {
    const cadastro = await buscarCadastro(id, referencia)
    if (!cadastro) throw new SnapshotInvalidoError(ano, `senador ${id} sem cadastro`)
    const porTipo: Record<string, number> = {}
    let total = 0
    for (const d of lancamentos) {
      const c = centavos(d.valorReembolsado)
      total += c
      const tipo = d.tipoDespesa || TIPO_NAO_INFORMADO
      porTipo[tipo] = (porTipo[tipo] ?? 0) + c
    }
    return {
      id,
      ...cadastro,
      foto: `https://www.senado.leg.br/senadores/img/fotos-oficiais/senador${id}.jpg`,
      total: reais(total),
      lancamentos: lancamentos.length,
      porTipo: Object.fromEntries(Object.entries(porTipo).map(([t, c]) => [t, reais(c)])),
    }
  })
  // O histórico de mandatos pode não trazer a filiação de quem acabou de tomar posse
  if (buscarPartidosAtuais && hoje.startsWith(`${ano}-`) && senadores.some((s) => !s.partido)) {
    const atuais = await buscarPartidosAtuais()
    for (const s of senadores) s.partido ??= atuais.get(s.id) ?? null
  }
  senadores.sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome, 'pt-BR'))

  return {
    versao: 1,
    ano,
    geradoEm: agora().toISOString(),
    fonte: FONTE,
    total: reais(despesas.reduce((s, d) => s + centavos(d.valorReembolsado), 0)),
    lancamentos: despesas.length,
    negativos: despesas.filter((d) => d.valorReembolsado < 0).length,
    repetidos,
    senadores,
  }
}

/** Mínimo de senadores com despesa num ano encerrado (são 81 cadeiras). */
export const MINIMO_SENADORES_ANO_FECHADO = 75
/** Queda do total, em relação ao snapshot anterior, que é tratada como falha da API. */
export const QUEDA_MAXIMA = 0.1

export function validarSnapshot(snapshot: SnapshotCeaps, anoAtual: number, anterior?: { total: number }): void {
  const falhar = (motivo: string) => {
    throw new SnapshotInvalidoError(snapshot.ano, motivo)
  }
  if (snapshot.total <= 0) falhar('soma do ano igual a zero')
  if (snapshot.ano < anoAtual && snapshot.senadores.length < MINIMO_SENADORES_ANO_FECHADO) {
    falhar(`só ${snapshot.senadores.length} senador(es) com despesa num ano encerrado`)
  }
  if (anterior && snapshot.total < anterior.total * (1 - QUEDA_MAXIMA)) {
    falhar(`o total caiu mais de ${QUEDA_MAXIMA * 100}% em relação ao snapshot anterior`)
  }
}

/** Em janeiro e fevereiro, o ano corrente sem lançamentos e sem snapshot ainda não é erro. */
export function aindaSemDados(
  snapshot: SnapshotCeaps,
  { anoAtual, mesAtual, existeAnterior }: { anoAtual: number; mesAtual: number; existeAnterior: boolean }
): boolean {
  return snapshot.ano === anoAtual && mesAtual <= 2 && !existeAnterior && snapshot.lancamentos === 0
}

export function anosDoGrupo(grupo: 'diario' | 'mensal', anoAtual: number): number[] {
  if (grupo === 'diario') return [anoAtual, anoAtual - 1]
  const anos: number[] = []
  for (let a = 2019; a <= anoAtual - 2; a++) anos.push(a)
  return anos
}
