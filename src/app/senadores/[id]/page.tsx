import Link from 'next/link'
import { notFound } from 'next/navigation'
import Despesas from '@/components/senadores/Despesas'
import Escritorios from '@/components/senadores/Escritorios'
import Historico from '@/components/senadores/Historico'
import Recursos from '@/components/senadores/Recursos'
import SeletorAno from '@/components/senadores/SeletorAno'
import {
  buscarAnosPublicados,
  buscarDetalhe,
  buscarSnapshot,
  detalheDoSenador,
  formatarData,
  formatarMoeda,
  situacaoDasDespesas,
} from '@/lib/ceaps/leitura'
import { buscarEscritorios, escritoriosDoSenador } from '@/lib/escritorios'
import { anosDoPerfil, buscarRecursos, situacaoDosRecursos } from '@/lib/recursos/leitura'
import { buscarEmExercicio, buscarPerfil, fotoSenador } from '@/lib/senado'

export default async function PaginaSenador({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()

  const indice = await buscarAnosPublicados()
  const publicados = indice ?? []
  // Os outros recursos existem antes da primeira despesa do ano: consultar também o ano corrente
  const anoAtual = Number(
    new Intl.DateTimeFormat('en', { timeZone: 'America/Sao_Paulo', year: 'numeric' }).format(new Date())
  )
  const anosConsultados = [...new Set([anoAtual, ...publicados])]
  const [resumos, emExercicio, perfil, arquivos, escritorios] = await Promise.all([
    Promise.all(publicados.map((a) => buscarSnapshot(a))),
    buscarEmExercicio(),
    buscarPerfil(id),
    Promise.all(anosConsultados.map((a) => buscarRecursos(a))),
    buscarEscritorios(),
  ])
  const { comDespesa, anosComFalha, semDespesas } = situacaoDasDespesas(indice, resumos, id)
  const atual = emExercicio?.find((s) => s.id === id)

  if (!atual && comDespesa.length === 0) {
    // Sem as fontes não dá para afirmar que o senador não existe
    if (!emExercicio || resumos.some((r) => !r) || publicados.length === 0) {
      return <p className="p-10 text-center">Perfil temporariamente indisponível.</p>
    }
    notFound()
  }

  const pedido = Number((await searchParams).ano)
  const { ano, anos } = anosDoPerfil(
    pedido || null,
    comDespesa.map((d) => d.ano),
    anosConsultados.filter((_, i) => situacaoDosRecursos(arquivos[i], id).estado === 'ok')
  )
  const escolhido = comDespesa.find((d) => d.ano === ano)
  const { nome, partido, uf } = atual ?? comDespesa[0].senador
  const detalhe = escolhido ? await buscarDetalhe(escolhido.ano) : null

  let avisoSemDespesas = 'Não há despesas da cota publicadas para este senador.'
  if (semDespesas === 'indisponivel' || (ano !== null && (!indice || anosComFalha.includes(ano)))) {
    avisoSemDespesas = 'Despesas da cota temporariamente indisponíveis.'
  } else if (ano !== null) {
    avisoSemDespesas = publicados.includes(ano)
      ? `Não há despesas da cota publicadas para este senador em ${ano}.`
      : `Ainda não há despesas da cota publicadas para ${ano}.`
  }

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-8">
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fotoSenador(id)} alt="" className="h-20 w-20 rounded-full bg-gray-200 object-cover" />
        <div>
          <h1 className="text-xl font-bold text-gray-800">{nome}</h1>
          <p className="text-sm text-gray-600">
            {partido ?? 'Sem informação'} · {uf} · {atual ? 'em exercício' : emExercicio ? 'fora de exercício' : ''}
          </p>
        </div>
      </div>

      <nav className="flex flex-wrap gap-4 text-sm font-medium">
        <Link href={`/senadores/${id}/votacoes`} className="text-blue-700 hover:underline">
          Como votou no plenário →
        </Link>
        <Link href={`/senadores/${id}/materias`} className="text-blue-700 hover:underline">
          Matérias de autoria →
        </Link>
      </nav>

      {anosComFalha.length > 0 && comDespesa.length > 0 && (
        <p className="text-sm text-amber-700">Não foi possível carregar os dados de: {anosComFalha.join(', ')}.</p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        {escolhido ? (
          <div>
            <p className="text-sm text-gray-500">Despesas da cota (CEAPS) em {escolhido.ano}</p>
            <p className="text-3xl font-bold text-gray-800">{formatarMoeda(escolhido.senador.total)}</p>
            <p className="text-xs text-gray-500">
              {escolhido.senador.lancamentos} lançamentos. Atualizado em {formatarData(escolhido.geradoEm)}. Não indicam
              irregularidade.
            </p>
          </div>
        ) : (
          <p className="text-gray-600">{avisoSemDespesas}</p>
        )}
        {ano !== null && <SeletorAno id={id} ano={ano} anos={anos} />}
      </div>
      {escolhido && (
        <Despesas
          enderecoNotas={`/senadores/${id}/notas?ano=${escolhido.ano}`}
          porTipo={escolhido.senador.porTipo}
          detalhe={detalheDoSenador(detalhe, escolhido.geradoEm, id)}
        />
      )}
      {ano !== null && (
        <Recursos ano={ano} situacao={situacaoDosRecursos(arquivos[anosConsultados.indexOf(ano)] ?? null, id)} />
      )}

      {/* A lista é a de hoje: só vale para quem está em exercício */}
      {(atual || !emExercicio) && (
        <Escritorios
          escritorios={atual && escritorios ? escritoriosDoSenador(escritorios, atual.nome, atual.uf) : null}
        />
      )}

      {perfil ? (
        <Historico perfil={perfil} />
      ) : (
        <p className="text-sm text-gray-600">Mandatos e partidos temporariamente indisponíveis.</p>
      )}
    </main>
  )
}
