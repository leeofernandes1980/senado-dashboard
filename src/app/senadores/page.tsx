import Link from 'next/link'
import { buscarEmExercicio } from '@/lib/senado'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Senadores em exercício · Senado Dashboard' }

export default async function Senadores() {
  const senadores = await buscarEmExercicio()
  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <h1 className="text-lg font-semibold text-gray-800">Senadores em exercício</h1>
      {!senadores ? (
        <p className="py-10 text-center">Lista temporariamente indisponível: a API do Senado não respondeu.</p>
      ) : (
        <>
          <p className="text-sm text-gray-500">{senadores.length} senadores. Fonte: Dados Abertos do Senado.</p>
          <ul className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {senadores.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/senadores/${s.id}`}
                  className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3 hover:border-blue-400"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.foto} alt="" loading="lazy" className="h-11 w-11 rounded-full bg-gray-200 object-cover" />
                  <span>
                    <span className="block font-medium text-gray-800">{s.nome}</span>
                    <span className="text-xs text-gray-500">
                      {s.partido ?? 'Sem informação'} · {s.uf}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
