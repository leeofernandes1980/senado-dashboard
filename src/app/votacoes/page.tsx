import Link from 'next/link'
import SeletorAnoVotacoes from '@/components/votacoes/SeletorAno'
import { formatarData } from '@/lib/ceaps/leitura'
import { buscarAnosVotacoes, buscarVotacoes, rotuloResultado } from '@/lib/votacoes/leitura'

export const metadata = { title: 'Votações · Senado Dashboard' }

const dataBR = (iso: string) => iso.split('-').reverse().join('/')

export default async function Votacoes({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const indice = await buscarAnosVotacoes()
  const publicados = indice ?? []
  const pedido = Number((await searchParams).ano)
  const ano = publicados.includes(pedido) ? pedido : publicados[0]
  const dados = ano ? await buscarVotacoes(ano) : null

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <h1 className="text-lg font-semibold text-gray-800">Votações nominais do plenário{ano ? ` em ${ano}` : ''}</h1>
      {ano && <SeletorAnoVotacoes ano={ano} anos={publicados} />}
      {!dados ? (
        <p className="py-10 text-center">
          {indice?.length === 0 ? 'Ainda não há votações publicadas.' : 'Votações temporariamente indisponíveis.'}
        </p>
      ) : (
        <>
          <p className="text-sm text-gray-500">
            {dados.votacoes.length} votações, {dados.votacoes.filter((v) => v.secreta).length} secretas. Fonte: Dados
            Abertos do Senado. Atualizado em {formatarData(dados.geradoEm)}.
          </p>
          <ul className="space-y-3">
            {dados.votacoes.map((v) => (
              <li key={v.id} className="rounded-lg border border-gray-200 bg-white p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  <Link href={`/votacoes/${v.id}?ano=${ano}`} className="font-semibold text-blue-800 hover:underline">
                    {v.materia ?? 'Votação'} · {dataBR(v.data)}
                  </Link>
                  <span className="text-gray-600">
                    {rotuloResultado(v.resultado)}
                    {v.secreta && ' · secreta'}
                    {v.sim !== null && ` · Sim ${v.sim} · Não ${v.nao} · Abstenção ${v.abstencao}`}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-gray-600">{v.ementa ?? v.descricao}</p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
