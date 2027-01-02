import Link from 'next/link'
import { notFound } from 'next/navigation'
import { buscarAnosVotacoes, buscarVotacoes, rotuloResultado, rotuloVoto, votosDoSenador } from '@/lib/votacoes/leitura'

export const metadata = { title: 'Como votou · Senado Dashboard' }

export default async function VotacoesDoSenador({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const indice = await buscarAnosVotacoes()
  const publicados = indice ?? []
  const pedido = Number((await searchParams).ano)
  const ano = publicados.includes(pedido) ? pedido : publicados[0]
  const dados = ano ? await buscarVotacoes(ano) : null
  const nome = dados?.senadores[id]?.[0]
  const { linhas, contagem } = dados ? votosDoSenador(dados, id) : { linhas: [], contagem: [] }

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <Link href={`/senadores/${id}`} className="text-sm text-blue-700 hover:underline">← Voltar ao perfil</Link>
      <h1 className="text-lg font-semibold text-gray-800">
        Como votou{nome ? ` ${nome}` : ''}{ano ? ` em ${ano}` : ''}
      </h1>
      <nav className="flex flex-wrap gap-3 text-sm" aria-label="Ano">
        {publicados.map((a) => (
          <Link
            key={a}
            href={`/senadores/${id}/votacoes?ano=${a}`}
            className={a === ano ? 'font-bold text-gray-900' : 'text-blue-700 hover:underline'}
          >
            {a}
          </Link>
        ))}
      </nav>
      {!dados ? (
        <p>{indice?.length === 0 ? 'Ainda não há votações publicadas.' : 'Votações temporariamente indisponíveis.'}</p>
      ) : linhas.length === 0 ? (
        <p>Nenhuma votação nominal registrada para este senador no ano.</p>
      ) : (
        <>
          <ul className="flex flex-wrap gap-2 text-sm">
            {contagem.map(([sigla, n]) => (
              <li key={sigla} className="rounded-full border border-gray-200 bg-white px-3 py-1">
                {rotuloVoto(sigla)}: <strong>{n}</strong>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500">
            Licença e missão oficial não são falta. Em votação secreta, a posição não é divulgada.
          </p>
          <ul className="space-y-2">
            {linhas.map(({ votacao: v, voto }) => (
              <li key={v.id} className="rounded-lg border border-gray-200 bg-white p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <Link href={`/votacoes/${v.id}?ano=${ano}`} className="font-medium text-blue-800 hover:underline">
                    {v.materia ?? 'Votação'} · {v.data.split('-').reverse().join('/')}
                  </Link>
                  <strong>{rotuloVoto(voto)}</strong>
                </div>
                <p className="mt-1 line-clamp-2 text-gray-600">{v.ementa ?? v.descricao}</p>
                <p className="text-xs text-gray-500">{rotuloResultado(v.resultado)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
