import Ranking from '@/components/ranking/Ranking'

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const params = await searchParams
  const texto = (v: string | string[] | undefined) => (typeof v === 'string' && v ? v : null)
  const ano = Number(texto(params.ano))

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
      <header>
        <h1 className="text-2xl font-bold text-gray-800">Senado Dashboard</h1>
        <p className="text-sm text-gray-600">Projeto independente, sem vínculo com o Senado Federal.</p>
      </header>
      <Ranking
        anoPedido={Number.isInteger(ano) && ano > 0 ? ano : null}
        uf={texto(params.uf)}
        partido={texto(params.partido)}
      />
    </main>
  )
}
