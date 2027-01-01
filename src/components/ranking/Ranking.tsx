import {
  buscarAnosPublicados,
  buscarSnapshot,
  desatualizado,
  filtrar,
  formatarData,
  formatarMoeda,
  opcoesDeFiltro,
  type Filtros as FiltrosRanking,
} from '@/lib/ceaps/leitura'
import Filtros from './Filtros'
import Tabela from './Tabela'

const anoNoBrasil = () =>
  Number(new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date()))

export default async function Ranking({ anoPedido, uf, partido }: { anoPedido: number | null } & FiltrosRanking) {
  const publicados = await buscarAnosPublicados()
  if (!publicados?.length) return <p className="py-10 text-center">Ranking temporariamente indisponível.</p>

  // O ano corrente aparece na lista antes de ter dados, mas a página abre no último publicado
  const atual = anoNoBrasil()
  const anos = publicados.includes(atual) ? publicados : [atual, ...publicados]
  const ano = anoPedido !== null && anos.includes(anoPedido) ? anoPedido : publicados[0]
  const snapshot = publicados.includes(ano) ? await buscarSnapshot(ano) : null

  const opcoes = opcoesDeFiltro(snapshot?.senadores ?? [])
  const filtros = <Filtros ano={ano} anos={anos} uf={uf} partido={partido} {...opcoes} />
  const titulo = <h2 className="text-lg font-semibold text-gray-800">Despesas da cota (CEAPS) em {ano}</h2>

  if (!snapshot) {
    return (
      <div className="space-y-4">
        {titulo}
        {filtros}
        <p className="py-10 text-center text-gray-600">
          {publicados.includes(ano)
            ? 'Ranking temporariamente indisponível.'
            : `Ainda não há despesas publicadas para ${ano}. A atualização é diária.`}
        </p>
      </div>
    )
  }

  const linhas = filtrar(snapshot.senadores, { uf, partido })
  const soma = linhas.reduce((s, l) => s + Math.round(l.total * 100), 0) / 100
  const ate = formatarData(snapshot.geradoEm)

  return (
    <div className="space-y-4">
      {titulo}
      <div className="space-y-1 text-sm text-gray-500">
        <p>
          {linhas.length} senador(es), entre titulares e suplentes com despesa no ano, somando{' '}
          <strong>{formatarMoeda(soma)}</strong>
          {ano === atual && ` (parcial, até ${ate})`}.
        </p>
        <p className="text-xs">
          Fonte:{' '}
          <a className="text-blue-600 underline" href="https://adm.senado.gov.br/adm-dadosabertos/swagger-ui/index.html">
            Dados Abertos Administrativos do Senado
          </a>
          . Atualizado em {ate}. Partido e UF são os do fim do ano (ou de hoje, no ano corrente). Valores reembolsados
          pela cota, já descontados os lançamentos negativos; não indicam irregularidade.
        </p>
        {desatualizado(snapshot, atual) && <p className="text-amber-700">Atenção: dados de {ate}.</p>}
      </div>
      {filtros}
      {linhas.length ? <Tabela linhas={linhas} ano={ano} /> : <p className="py-10 text-center">Nenhum senador com esses filtros.</p>}
    </div>
  )
}
