import Link from 'next/link'
import { notFound } from 'next/navigation'
import { buscarAnosPublicados } from '@/lib/ceaps/leitura'
import { paginaDaMateria } from '@/lib/materias/materias'
import { buscarDetalheMateria, buscarVotacoesDaMateria, type Detalhe } from '@/lib/proposicoes/detalhe'
import { buscarVotacoes, rotuloResultado } from '@/lib/votacoes/leitura'

export const metadata = { title: 'Proposição · Senado Dashboard' }

const RECENTES = 10
const dataBR = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/')
const caixa = 'rounded-lg border border-gray-200 bg-white p-4 text-sm'

function Passos({ passos }: { passos: Detalhe['tramitacao'] }) {
  return (
    <ul className="space-y-3">
      {passos.map((t) => (
        <li key={t.id}>
          <p className="text-xs text-gray-500">{dataBR(t.data)}{t.local && ` · ${t.local}`}</p>
          <p className="text-gray-700">{t.descricao}</p>
        </li>
      ))}
    </ul>
  )
}

/** Endereço da nossa página de cada votação; só existe para as que já estão no resumo publicado. */
async function enderecosDasVotacoes(votacoes: { id: number; data: string }[]) {
  const publicados = (await buscarAnosPublicados()) ?? []
  const anos = [...new Set(votacoes.map((v) => Number(v.data.slice(0, 4))))].filter((a) => publicados.includes(a))
  const resumos = await Promise.all(anos.map((a) => buscarVotacoes(a)))
  return new Map(resumos.flatMap((r) => r?.votacoes.map((v) => [v.id, `/votacoes/${v.id}?ano=${r.ano}`] as const) ?? []))
}

export default async function PaginaProposicao({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const [p, votacoes] = await Promise.all([buscarDetalheMateria(id), buscarVotacoesDaMateria(id)])
  if (p === 'inexistente') notFound()
  if (!p) return <p className="p-10 text-center">Proposição temporariamente indisponível.</p>
  const enderecos = votacoes?.length ? await enderecosDasVotacoes(votacoes) : new Map<number, string>()

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <Link href="/proposicoes" className="text-sm text-blue-700 hover:underline">← Proposições</Link>
      <div className="space-y-2">
        <h1 className="text-xl font-bold text-gray-800">{p.identificacao}</h1>
        {p.apelido && <p className="font-medium text-gray-800">{p.apelido}</p>}
        <p className="text-gray-700">{p.ementa}</p>
        <p className="flex flex-wrap gap-4 text-sm">
          {p.documento && (
            <a href={p.documento} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">Texto original</a>
          )}
          {p.codigo && (
            <a href={paginaDaMateria(p.codigo)} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
              Página oficial no Senado
            </a>
          )}
        </p>
      </div>

      <dl className={`${caixa} grid gap-3 sm:grid-cols-2`}>
        {[
          ['Apresentada em', p.data && dataBR(p.data)],
          ['Situação', p.situacao],
          ['Tramitando', p.tramitando === null ? null : p.tramitando ? 'Sim' : 'Não'],
          ['Decisão', p.decisao && [p.decisao.texto, p.decisao.data && dataBR(p.decisao.data), p.decisao.destino].filter(Boolean).join(' · ')],
          ['Norma gerada', p.norma],
          ['Assuntos', p.assuntos.join(', ')],
        ].map(
          ([rotulo, valor]) =>
            valor && (
              <div key={rotulo}>
                <dt className="text-xs text-gray-500">{rotulo}</dt>
                <dd className="text-gray-800">{valor}</dd>
              </div>
            )
        )}
      </dl>

      {p.autores.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold text-gray-800">{p.autores.length === 1 ? 'Autor' : `Autores (${p.autores.length})`}</h2>
          <ol className={`${caixa} grid list-inside list-decimal gap-1 sm:grid-cols-2 md:grid-cols-3`}>
            {p.autores.map((a, i) => (
              <li key={i}>
                {a.senador ? (
                  <Link href={`/senadores/${a.senador}`} className="text-blue-800 hover:underline">{a.nome}</Link>
                ) : (
                  a.nome
                )}
                {(a.partido || a.uf) && (
                  <span className="text-xs text-gray-500"> {[a.partido, a.uf].filter(Boolean).join(' · ')}</span>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-semibold text-gray-800">Votações nominais em plenário</h2>
        {!votacoes ? (
          <p className="text-sm">Votações temporariamente indisponíveis.</p>
        ) : votacoes.length === 0 ? (
          <p className="text-sm text-gray-600">Nenhuma votação nominal registrada. Votações simbólicas não aparecem aqui.</p>
        ) : (
          <ul className="space-y-2">
            {votacoes.map((v) => {
              const endereco = enderecos.get(v.id)
              return (
                <li key={v.id} className={caixa}>
                  <p className="font-medium">
                    {dataBR(v.data)} · {rotuloResultado(v.resultado)}
                    {v.secreta && ' · secreta'}
                  </p>
                  <p className="text-gray-700">{v.descricao}</p>
                  {endereco && <Link href={endereco} className="text-blue-700 hover:underline">Ver os votos →</Link>}
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {p.tramitacao.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold text-gray-800">Tramitação</h2>
          <div className={caixa}>
            <Passos passos={p.tramitacao.slice(0, RECENTES)} />
            {p.tramitacao.length > RECENTES && (
              <details className="mt-3">
                <summary className="cursor-pointer text-blue-700">
                  Ver os {p.tramitacao.length - RECENTES} registros anteriores
                </summary>
                <div className="mt-3">
                  <Passos passos={p.tramitacao.slice(RECENTES)} />
                </div>
              </details>
            )}
          </div>
        </section>
      )}

      {p.palavrasChave.length > 0 && (
        <p className="text-xs text-gray-500">Palavras-chave: {p.palavrasChave.join(', ')}</p>
      )}
    </main>
  )
}
