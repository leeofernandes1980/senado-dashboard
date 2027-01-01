import Link from 'next/link'
import { formatarMoeda, SEM_PARTIDO, type LinhaRanking } from '@/lib/ceaps/leitura'

export default function Tabela({ linhas, ano }: { linhas: LinhaRanking[]; ano: number }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
      <table className="w-full text-sm">
        <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-600">
          <tr>
            <th className="w-10 px-3 py-2 text-center">#</th>
            <th className="px-3 py-2 text-left">Senador(a)</th>
            <th className="hidden px-3 py-2 text-left sm:table-cell">Partido</th>
            <th className="hidden px-3 py-2 text-left sm:table-cell">UF</th>
            <th className="px-3 py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {linhas.map((s) => (
            <tr key={s.id} className="even:bg-gray-50">
              <td className="px-3 py-2 text-center text-gray-500">{s.posicao}</td>
              <td className="px-3 py-2">
                <div className="flex items-center gap-3">
                  {/* <img> direto: são fotos pequenas e dispensam o otimizador de imagens */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.foto} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full bg-gray-200 object-cover" />
                  <div>
                    <Link href={`/senadores/${s.id}?ano=${ano}`} className="font-medium text-blue-800 hover:underline">
                      {s.nome}
                    </Link>
                    <span className="block text-xs text-gray-500 sm:hidden">
                      {s.partido ?? SEM_PARTIDO} · {s.uf}
                    </span>
                  </div>
                </div>
              </td>
              <td className="hidden px-3 py-2 sm:table-cell">{s.partido ?? SEM_PARTIDO}</td>
              <td className="hidden px-3 py-2 sm:table-cell">{s.uf}</td>
              <td className="whitespace-nowrap px-3 py-2 text-right font-semibold">{formatarMoeda(s.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
