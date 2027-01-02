/**
 * Gera o resumo anual da CEAPS (um JSON por ano).
 *
 * Uso: npx tsx scripts/ceaps/gerar-snapshot.ts --saida <dir> (--grupo diario|mensal | --anos 2025,2026)
 *
 * Um ano rejeitado mantém o <dir>/<ano>.json anterior e o processo termina com código 1.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { gerarDetalhe } from '../../src/lib/ceaps/detalhe'
import { gerarNotas, notasARetirar } from '../../src/lib/ceaps/notas'
import { lerCadastro, type RespostaMandatos } from '../../src/lib/ceaps/cadastro'
import { comRepeticao, ErroHttp, lerRetryAfter } from '../../src/lib/ceaps/repeticao'
import { lerEmExercicio } from '../../src/lib/senado'
import {
  aindaSemDados,
  anosDoGrupo,
  API_ADM,
  API_LEGIS,
  gerarSnapshot,
  validarSnapshot,
  type DespesaCeaps,
} from '../../src/lib/ceaps/snapshot'

/** A lista de um ano tem até 10 MB e já levou 12 s. */
const TIMEOUT_MS = 90_000
/** A API aceita 10 requisições por segundo; ficamos em cerca de 6. */
const INTERVALO_MS = 150

const { values } = parseArgs({
  options: { saida: { type: 'string' }, grupo: { type: 'string' }, anos: { type: 'string' } },
})

const noBrasil = (opcoes: Intl.DateTimeFormatOptions) =>
  Number(new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', ...opcoes }).format(new Date()))
const anoAtual = noBrasil({ year: 'numeric' })
const mesAtual = noBrasil({ month: 'numeric' })

let requisicoes = 0
let repeticoes = 0
let proximaVaga = 0

async function buscarJson(url: string): Promise<unknown> {
  return comRepeticao(
    async () => {
      const vaga = Math.max(Date.now(), proximaVaga)
      proximaVaga = vaga + INTERVALO_MS
      await new Promise((r) => setTimeout(r, vaga - Date.now()))
      requisicoes++
      const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) })
      if (!res.ok) throw new ErroHttp(res.status, lerRetryAfter(res.headers.get('retry-after')))
      return res.json()
    },
    { aoRepetir: () => repeticoes++ }
  )
}

// O mesmo senador aparece em vários anos: uma chamada por execução
const mandatos = new Map<number, Promise<unknown>>()
function buscarMandatos(id: number) {
  let resposta = mandatos.get(id)
  if (!resposta) mandatos.set(id, (resposta = buscarJson(`${API_LEGIS}/senador/${id}/mandatos`)))
  return resposta
}

async function buscarPartidosAtuais() {
  const emExercicio = lerEmExercicio(await buscarJson(`${API_LEGIS}/senador/lista/atual`))
  return new Map(emExercicio.map((s) => [s.id, s.partido]))
}

async function main() {
  const { saida, grupo } = values
  if (!saida) throw new Error('--saida é obrigatório')
  const anos = values.anos
    ? values.anos.split(',').map(Number)
    : grupo === 'diario' || grupo === 'mensal'
      ? anosDoGrupo(grupo, anoAtual)
      : []
  if (anos.length === 0 || anos.some((a) => !Number.isInteger(a))) throw new Error('informe --grupo diario|mensal ou --anos')

  mkdirSync(saida, { recursive: true })
  const falhas: number[] = []
  for (const ano of anos) {
    const arquivo = join(saida, `${ano}.json`)
    const existeAnterior = existsSync(arquivo)
    try {
      let despesas: unknown
      const snapshot = await gerarSnapshot(ano, {
        buscarDespesas: async (a) => (despesas = await buscarJson(`${API_ADM}/senadores/despesas_ceaps/${a}`)),
        buscarCadastro: async (id, data) => lerCadastro((await buscarMandatos(id)) as RespostaMandatos, data),
        buscarPartidosAtuais,
      })
      if (aindaSemDados(snapshot, { anoAtual, mesAtual, existeAnterior })) {
        console.log(`::warning::CEAPS ${ano} ainda sem lançamentos; ano não publicado`)
        continue
      }
      validarSnapshot(snapshot, anoAtual, existeAnterior ? JSON.parse(readFileSync(arquivo, 'utf8')) : undefined)
      // `gerarSnapshot` já conferiu o formato das despesas
      const detalhe = JSON.stringify(gerarDetalhe(snapshot, despesas as DespesaCeaps[])) + '\n'
      const notas = gerarNotas(ano, despesas as DespesaCeaps[])
      writeFileSync(join(saida, `detalhe-${ano}.json`), detalhe)
      for (const n of notas) {
        writeFileSync(join(saida, `notas-${ano}-${n.senador}.json`), JSON.stringify(n) + '\n')
      }
      writeFileSync(arquivo, JSON.stringify(snapshot) + '\n')
      const retiradas = notasARetirar(readdirSync(saida), ano, notas.map((n) => n.senador))
      for (const a of retiradas) unlinkSync(join(saida, a))
      console.log(`${ano}: ${retiradas.length} arquivo(s) de notas retirado(s)`)
      const total = snapshot.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })
      console.log(
        `OK ${ano}: R$ ${total}, ${snapshot.lancamentos} lançamentos (${snapshot.negativos} negativos, ` +
          `${snapshot.repetidos} repetidos), ${snapshot.senadores.length} senadores, ` +
          `${snapshot.senadores.filter((s) => !s.partido).length} sem partido`
      )
    } catch (err) {
      console.error(`FALHOU ${ano}: ${(err as Error).message}; snapshot anterior mantido`)
      falhas.push(ano)
    }
  }
  console.log(`Requisições: ${requisicoes}, repetições: ${repeticoes}`)
  if (falhas.length > 0) {
    console.error(`Anos com falha: ${falhas.join(', ')}`)
    process.exitCode = 1
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
