import Link from 'next/link'
import { notFound } from 'next/navigation'
import { agruparVotos, buscarAnosVotacoes, buscarVotacoes, rotuloResultado, rotuloVoto } from '@/lib/votacoes/leitura'

export default async function PaginaVotacao({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const id = Number((await params).id)
  const ano = Number((await searchParams).ano)
  if (!Number.isInteger(id)) notFound()
  const anos = await buscarAnosVotacoes()
  if (!anos) return <p className="p-10 text-center">Votação temporariamente indisponível.</p>
  if (anos.length === 0) return <p className="p-10 text-center">Ainda não há votações publicadas.</p>
  if (!anos.includes(ano)) notFound()
  const dados = await buscarVotacoes(ano)
  if (!dados) return <p className="p-10 text-center">Votação temporariamente indisponível.</p>
  const v = dados.votacoes.find((x) => x.id === id)
  if (!v) notFound()

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <Link href={`/votacoes?ano=${ano}`} className="text-sm text-blue-700 hover:underline">← Votações de {ano}</Link>
      <div className="space-y-2">
        <h1 className="text-lg font-semibold text-gray-800">
          {v.materia ?? 'Votação'} · {v.data.split('-').reverse().join('/')}
        </h1>
        {v.ementa && <p className="text-sm text-gray-700">{v.ementa}</p>}
        {v.descricao && <p className="text-sm text-gray-500">{v.descricao}</p>}
        <p className="font-medium">
          {rotuloResultado(v.resultado)}
          {v.sim !== null && ` · Sim ${v.sim} · Não ${v.nao} · Abstenção ${v.abstencao}`}
        </p>
        {v.secreta && (
          <p className="text-sm text-amber-700">Votação secreta: é possível saber quem votou, mas não como votou.</p>
        )}
      </div>
      {v.votos.length === 0 && <p className="text-sm">A API não traz a lista de votos desta votação.</p>}
      {agruparVotos(v).map(([sigla, votos]) => (
        <section key={sigla} className="space-y-2">
          <h2 className="font-semibold text-gray-800">
            {rotuloVoto(sigla)} ({votos.length})
          </h2>
          <ul className="grid gap-1 rounded-lg border border-gray-200 bg-white p-3 text-sm sm:grid-cols-2 md:grid-cols-3">
            {votos.map(([cod, , partido]) => {
              const [nome, uf] = dados.senadores[cod] ?? [String(cod), '']
              return (
                <li key={cod}>
                  <Link href={`/senadores/${cod}`} className="text-blue-800 hover:underline">{nome}</Link>{' '}
                  <span className="text-xs text-gray-500">
                    {partido ?? 'Sem informação'} · {uf}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </main>
  )
}
