/**
 * Gera recursos-{ano}.json (gastos fora da cota, benefícios e equipe). Uso:
 * npx tsx scripts/recursos/gerar-snapshot.ts --saida <dir> [--anos 2025,2026]
 *
 * Sem --anos gera todos desde 2019, qualquer que seja o --grupo: a API responde 404 para quem
 * saiu do exercício, então quem volta de licença precisa ser capturado no mesmo dia. Roda
 * depois do script da CEAPS, que fornece os senadores de cada ano.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { comRepeticao, ErroHttp, lerRetryAfter } from '../../src/lib/ceaps/repeticao'
import { API_ADM, API_LEGIS, type SnapshotCeaps } from '../../src/lib/ceaps/snapshot'
import { gerarRecursos } from '../../src/lib/recursos/snapshot'
import { lerEmExercicio } from '../../src/lib/senado'

const PRIMEIRO_ANO = 2019
/** A API aceita 10 requisições por segundo; ficamos em cerca de 6. */
const INTERVALO_MS = 150

const { values } = parseArgs({
  options: { saida: { type: 'string' }, grupo: { type: 'string' }, anos: { type: 'string' } },
})

const anoAtual = Number(
  new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date())
)

let proximaVaga = 0

const buscarJson = (url: string) =>
  comRepeticao(async () => {
    const vaga = Math.max(Date.now(), proximaVaga)
    proximaVaga = vaga + INTERVALO_MS
    await new Promise((r) => setTimeout(r, vaga - Date.now()))
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30_000) })
    if (!res.ok) throw new ErroHttp(res.status, lerRetryAfter(res.headers.get('retry-after')))
    return res.json() as Promise<unknown>
  })

const buscarRecursos = (id: number, ano: number) =>
  buscarJson(`${API_ADM}/senadores/${id}/recursos-utilizados?ano=${ano}`).catch((err) => {
    if (err instanceof ErroHttp && err.status === 404) return null
    throw err
  })

const ler = <T>(arquivo: string): T | undefined =>
  existsSync(arquivo) ? (JSON.parse(readFileSync(arquivo, 'utf8')) as T) : undefined

async function main() {
  const { saida } = values
  if (!saida) throw new Error('--saida é obrigatório')
  const anos = values.anos
    ? values.anos.split(',').map(Number)
    : Array.from({ length: anoAtual - PRIMEIRO_ANO + 1 }, (_, i) => PRIMEIRO_ANO + i)
  if (anos.some((a) => !Number.isInteger(a))) throw new Error('--anos inválido')

  mkdirSync(saida, { recursive: true })
  const emExercicio = lerEmExercicio(await buscarJson(`${API_LEGIS}/senador/lista/atual`)).map((s) => s.id)
  for (const ano of anos) {
    const arquivo = join(saida, `recursos-${ano}.json`)
    try {
      const comDespesa = ler<SnapshotCeaps>(join(saida, `${ano}.json`))?.senadores.map((s) => s.id) ?? []
      const { snapshot, semResposta, falhas } = await gerarRecursos(ano, {
        ids: [...new Set([...emExercicio, ...comDespesa])],
        emExercicio,
        anterior: ler(arquivo),
        buscar: buscarRecursos,
      })
      const total = Object.keys(snapshot.senadores).length
      if (total === 0) {
        console.log(`::warning::Recursos de ${ano}: nenhum dado; ano não publicado`)
      } else {
        writeFileSync(arquivo, JSON.stringify(snapshot) + '\n')
        console.log(`OK recursos ${ano}: ${total} senadores gravados, ${semResposta} sem resposta (404)`)
      }
      if (falhas.length) {
        console.error(`FALHOU recursos ${ano}: senadores ${falhas.join(', ')}; o que havia deles foi mantido`)
        process.exitCode = 1
      }
    } catch (err) {
      console.error(`FALHOU recursos ${ano}: ${(err as Error).message}; arquivo anterior mantido`)
      process.exitCode = 1
    }
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
