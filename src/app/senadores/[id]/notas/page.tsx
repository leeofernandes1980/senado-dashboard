import Link from 'next/link'
import { notFound } from 'next/navigation'
import { chaveFornecedor } from '@/lib/ceaps/detalhe'
import { buscarAnosPublicados, buscarNotas, buscarSnapshot, formatarMoeda } from '@/lib/ceaps/leitura'
import { filtrarNotas, situacaoDasNotas } from '@/lib/ceaps/notas'

export const metadata = { title: 'Notas · Senado Dashboard' }

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']
const data = (iso: string | null) => (iso ? iso.split('-').reverse().join('/') : '—')

export default async function Notas({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const busca = await searchParams
  const publicados = (await buscarAnosPublicados()) ?? []
  const pedido = Number(busca.ano)
  const ano = publicados.includes(pedido) ? pedido : publicados[0]
  const mes = Number(busca.mes) || null
  const fornecedor = typeof busca.fornecedor === 'string' && busca.fornecedor ? busca.fornecedor : null

  const [lido, resumo] = ano ? await Promise.all([buscarNotas(ano, id), buscarSnapshot(ano)]) : [null, null]
  const nome = resumo?.senadores.find((s) => s.id === id)?.nome
  const voltar = `/senadores/${id}${ano ? `?ano=${ano}` : ''}`

  const situacao = situacaoDasNotas(resumo, lido, id)
  if (situacao.estado !== 'ok') {
    return (
      <main className="mx-auto max-w-4xl space-y-3 p-4 sm:p-8">
        <Link href={voltar} className="text-sm text-blue-700 hover:underline">← Voltar ao perfil</Link>
        <p>
          {situacao.estado === 'indisponivel'
            ? 'Notas temporariamente indisponíveis.'
            : `Não há notas disponíveis para este senador${ano ? ` em ${ano}` : ''}.`}
        </p>
      </main>
    )
  }
  const { arquivo } = situacao

  const linhas = filtrarNotas(arquivo.notas, { mes, fornecedor })
  const soma = linhas.reduce((s, n) => s + Math.round(n.valor * 100), 0) / 100
  const fornecedores = [...new Map(arquivo.notas.map((n) => [chaveFornecedor(n), n.fornecedor]))].sort((a, b) =>
    a[1].localeCompare(b[1], 'pt-BR')
  )
  const classe = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm'

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <Link href={voltar} className="text-sm text-blue-700 hover:underline">← Voltar ao perfil</Link>
      <h1 className="text-lg font-semibold text-gray-800">
        Lançamentos {nome ? `de ${nome} ` : ''}em {ano}
      </h1>

      <form method="get" className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
        <input type="hidden" name="ano" value={ano} />
        <select name="mes" aria-label="Mês" className={classe} defaultValue={mes ?? ''} key={`m${mes}`}>
          <option value="">Todos os meses</option>
          {MESES.map((m, i) => (
            <option key={m} value={i + 1}>{m}</option>
          ))}
        </select>
        <select
          name="fornecedor"
          aria-label="Fornecedor"
          className={`${classe} max-w-full`}
          defaultValue={fornecedor ?? ''}
          key={`f${fornecedor}`}
        >
          <option value="">Todos os fornecedores</option>
          {fornecedores.map(([chave, rotulo]) => (
            <option key={chave} value={chave}>{rotulo}</option>
          ))}
        </select>
        <button className="rounded-lg bg-blue-700 px-4 py-2 font-medium text-white">Filtrar</button>
      </form>

      <p className="text-sm text-gray-500">
        {linhas.length} lançamento(s), somando <strong>{formatarMoeda(soma)}</strong>. A nota abre no portal do Senado;
        nem todo lançamento tem arquivo publicado. O mês do filtro é o de competência; a data do documento pode ser de outro.
      </p>

      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase text-gray-600">
            <tr>
              <th className="px-3 py-2 text-left">Data</th>
              <th className="px-3 py-2 text-left">Fornecedor e tipo</th>
              <th className="px-3 py-2 text-right">Valor</th>
              <th className="px-3 py-2 text-right">Nota</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {linhas.map((n) => (
              <tr key={n.id}>
                <td className="whitespace-nowrap px-3 py-2 text-gray-500">{data(n.data)}</td>
                <td className="px-3 py-2">
                  {n.fornecedor}
                  <span className="block text-xs text-gray-500">{n.tipo}</span>
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-medium">{formatarMoeda(n.valor)}</td>
                <td className="whitespace-nowrap px-3 py-2 text-right">
                  <a href={`/nota/${n.id}`} target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
                    Abrir
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  )
}
