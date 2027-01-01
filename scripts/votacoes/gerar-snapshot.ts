/**
 * Gera votacoes-{ano}.json. Uso:
 * npx tsx scripts/votacoes/gerar-snapshot.ts --saida <dir> (--grupo diario|mensal | --anos 2025,2026)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { comRepeticao, ErroHttp, lerRetryAfter } from '../../src/lib/ceaps/repeticao'
import { anosDoGrupo, API_LEGIS } from '../../src/lib/ceaps/snapshot'
import { aindaSemVotacoes, montarSnapshot, validarVotacoes } from '../../src/lib/votacoes/snapshot'

const { values } = parseArgs({
  options: { saida: { type: 'string' }, grupo: { type: 'string' }, anos: { type: 'string' } },
})

const noBrasil = (opcoes: Intl.DateTimeFormatOptions) =>
  Number(new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', ...opcoes }).format(new Date()))
const anoAtual = noBrasil({ year: 'numeric' })
const mesAtual = noBrasil({ month: 'numeric' })

const buscarAno = (ano: number) =>
  comRepeticao(async () => {
    const res = await fetch(`${API_LEGIS}/votacao?dataInicio=${ano}-01-01&dataFim=${ano}-12-31`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(90_000),
    })
    if (!res.ok) throw new ErroHttp(res.status, lerRetryAfter(res.headers.get('retry-after')))
    return res.json() as Promise<unknown>
  })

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
  for (const ano of anos) {
    const arquivo = join(saida, `votacoes-${ano}.json`)
    const existeAnterior = existsSync(arquivo)
    try {
      const snapshot = montarSnapshot(ano, await buscarAno(ano))
      if (aindaSemVotacoes(snapshot, { anoAtual, mesAtual, existeAnterior })) {
        console.log(`::warning::Votações de ${ano}: ainda nenhuma; ano não publicado`)
        continue
      }
      validarVotacoes(snapshot, existeAnterior ? JSON.parse(readFileSync(arquivo, 'utf8')) : undefined)
      writeFileSync(arquivo, JSON.stringify(snapshot) + '\n')
      const secretas = snapshot.votacoes.filter((v) => v.secreta).length
      console.log(`OK votações ${ano}: ${snapshot.votacoes.length} (${secretas} secretas)`)
    } catch (err) {
      console.error(`FALHOU votações ${ano}: ${(err as Error).message}; arquivo anterior mantido`)
      process.exitCode = 1
    }
  }
}

main().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
