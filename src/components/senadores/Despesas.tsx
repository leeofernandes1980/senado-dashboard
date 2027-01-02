import Link from 'next/link'
import { chaveFornecedor, type DetalheSenador } from '@/lib/ceaps/detalhe'
import { formatarMoeda } from '@/lib/ceaps/leitura'

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
export const MAXIMO_FORNECEDORES = 20

/** Barras horizontais; valor negativo (estorno maior que o gasto) fica sem barra. */
function Barras({ itens }: { itens: [string, number][] }) {
  const maior = Math.max(...itens.map(([, v]) => v), 1)
  return (
    <ul className="space-y-2 rounded-lg border border-gray-200 bg-white p-4 text-sm">
      {itens.map(([rotulo, valor]) => (
        <li key={rotulo}>
          <div className="flex justify-between gap-3">
            <span>{rotulo}</span>
            <span className="whitespace-nowrap font-medium">{formatarMoeda(valor)}</span>
          </div>
          <div className="mt-1 h-1.5 rounded bg-gray-100">
            <div className="h-1.5 rounded bg-blue-500" style={{ width: `${(Math.max(valor, 0) / maior) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function Despesas({
  porTipo,
  detalhe,
  enderecoNotas,
}: {
  /** `/senadores/{id}/notas?ano={ano}` */
  enderecoNotas: string
  porTipo: Record<string, number>
  detalhe: DetalheSenador | null
}) {
  const fornecedores = detalhe?.fornecedores.slice(0, MAXIMO_FORNECEDORES) ?? []
  const restantes = detalhe?.fornecedores.slice(MAXIMO_FORNECEDORES) ?? []
  const somaRestantes = restantes.reduce((s, f) => s + Math.round(f.total * 100), 0) / 100
  // As notas vêm de outro arquivo: o link vale mesmo sem o detalhamento
  const linkNotas = (
    <Link href={enderecoNotas} className="text-sm text-blue-700 hover:underline">
      Ver todos os lançamentos e notas
    </Link>
  )
  return (
    <div className="space-y-6">
      <section className="space-y-2">
        <h2 className="font-semibold text-gray-800">Por tipo de despesa</h2>
        <Barras itens={Object.entries(porTipo).sort(([, a], [, b]) => b - a)} />
      </section>
      {!detalhe ? (
        <div className="space-y-2">
          <p className="text-sm text-gray-600">Detalhamento temporariamente indisponível; tente de novo em alguns minutos.</p>
          {linkNotas}
        </div>
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="font-semibold text-gray-800">Por mês</h2>
            <Barras itens={detalhe.porMes.map((v, i) => [MESES[i], v])} />
          </section>
          <section className="space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-semibold text-gray-800">Fornecedores</h2>
              {linkNotas}
            </div>
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
              <table className="w-full text-sm">
                <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-600">
                  <tr>
                    <th className="px-3 py-2 text-left">Fornecedor</th>
                    <th className="px-3 py-2 text-right">Lançamentos</th>
                    <th className="px-3 py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {fornecedores.map((f) => (
                    <tr key={f.cnpj ?? f.nome}>
                      <td className="px-3 py-2">
                        <Link
                          href={`${enderecoNotas}&fornecedor=${encodeURIComponent(chaveFornecedor(f))}`}
                          className="text-blue-800 hover:underline"
                        >
                          {f.nome}
                        </Link>
                        {f.cnpj && <span className="block text-xs text-gray-500">{f.cnpj}</span>}
                      </td>
                      <td className="px-3 py-2 text-right">{f.lancamentos}</td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-medium">{formatarMoeda(f.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {restantes.length > 0 && (
              <p className="text-sm text-gray-500">
                Mais {restantes.length} fornecedor(es), somando {formatarMoeda(somaRestantes)}.
              </p>
            )}
          </section>
        </>
      )}
    </div>
  )
}
