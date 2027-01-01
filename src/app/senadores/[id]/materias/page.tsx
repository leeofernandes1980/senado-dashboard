import Link from 'next/link'
import { notFound } from 'next/navigation'
import { buscarAnosPublicados, buscarSnapshot } from '@/lib/ceaps/leitura'
import { buscarMaterias, contarPorSigla, paginaDaMateria, PRIMEIRO_ANO, type Materia } from '@/lib/materias/materias'
import { buscarEmExercicio } from '@/lib/senado'

export const metadata = { title: 'Matérias · Senado Dashboard' }

const PAPEL = { autor: 'Autor único', primeiro: 'Primeiro signatário', coautor: 'Coautoria', outro: 'Consta como autor' }

/** Nome pelo cadastro atual ou, para quem saiu, pelo resumo de despesas mais recente. */
async function nomeDoSenador(id: number): Promise<string | null | undefined> {
  const emExercicio = await buscarEmExercicio()
  const atual = emExercicio?.find((s) => s.id === id)
  if (atual) return atual.nome
  const publicados = await buscarAnosPublicados()
  const resumos = await Promise.all((publicados ?? []).map((a) => buscarSnapshot(a)))
  for (const r of resumos) {
    const senador = r?.senadores.find((s) => s.id === id)
    if (senador) return senador.nome
  }
  // `undefined`: as fontes falharam e não dá para afirmar que o senador não existe
  return emExercicio && publicados && resumos.every(Boolean) ? null : undefined
}

export default async function MateriasDoSenador({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const id = Number((await params).id)
  if (!Number.isInteger(id) || id <= 0) notFound()
  const nome = await nomeDoSenador(id)
  if (nome === null) notFound()
  if (nome === undefined) return <p className="p-10 text-center">Matérias temporariamente indisponíveis.</p>

  const busca = await searchParams
  const anoAtual = new Date().getFullYear()
  const anos = Array.from({ length: anoAtual - PRIMEIRO_ANO + 1 }, (_, i) => anoAtual - i)
  const pedido = Number(busca.ano)
  let ano = anos.includes(pedido) ? pedido : anoAtual
  let materias = await buscarMaterias(id, ano, nome)
  // Sem ano pedido e com o ano corrente ainda vazio, abre o anterior
  if (!anos.includes(pedido) && materias?.length === 0) {
    ano = anoAtual - 1
    materias = await buscarMaterias(id, ano, nome)
  }

  const propria = (m: Materia) => m.papel === 'autor' || m.papel === 'primeiro'
  const soPropria = busca.papel === 'propria'
  const base = (materias ?? []).filter((m) => !soPropria || propria(m))
  const siglas = contarPorSigla(base)
  const sigla = siglas.find(([s]) => s === busca.tipo)?.[0]
  const lista = sigla ? base.filter((m) => m.sigla === sigla) : base

  const endereco = (tipo: string | undefined, principal: boolean) => {
    const q = new URLSearchParams({ ano: String(ano) })
    if (tipo) q.set('tipo', tipo)
    if (principal) q.set('papel', 'propria')
    return `/senadores/${id}/materias?${q}`
  }
  const chip = (ativo: boolean) =>
    `rounded-full border px-3 py-1 ${ativo ? 'border-blue-700 bg-blue-700 text-white' : 'border-gray-200 bg-white text-blue-800 hover:underline'}`

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <Link href={`/senadores/${id}`} className="text-sm text-blue-700 hover:underline">← Voltar ao perfil</Link>
      <h1 className="text-lg font-semibold text-gray-800">Matérias de {nome} em {ano}</h1>
      <nav className="flex flex-wrap gap-3 text-sm" aria-label="Ano">
        {anos.map((a) => (
          <Link
            key={a}
            href={`/senadores/${id}/materias?ano=${a}`}
            className={a === ano ? 'font-bold text-gray-900' : 'text-blue-700 hover:underline'}
          >
            {a}
          </Link>
        ))}
      </nav>
      {!materias ? (
        <p>Matérias temporariamente indisponíveis.</p>
      ) : materias.length === 0 ? (
        <p>Nenhuma matéria de {ano} com autoria deste senador.</p>
      ) : (
        <>
          <p className="text-sm text-gray-600">
            {materias.length} matérias, {materias.filter(propria).length} como autor único ou primeiro signatário. A
            lista inclui coautorias: uma PEC, por exemplo, precisa de muitas assinaturas.
          </p>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link href={endereco(sigla, false)} className={chip(!soPropria)}>Todas</Link>
            <Link href={endereco(sigla, true)} className={chip(soPropria)}>Autor único ou primeiro signatário</Link>
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <Link href={endereco(undefined, soPropria)} className={chip(!sigla)}>Todos os tipos ({base.length})</Link>
            {siglas.map(([s, n]) => (
              <Link key={s} href={endereco(s, soPropria)} className={chip(s === sigla)}>{s} ({n})</Link>
            ))}
          </div>
          <ul className="space-y-2">
            {lista.map((m) => (
              <li key={m.id} className="rounded-lg border border-gray-200 bg-white p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  {m.codigo ? (
                    <a href={paginaDaMateria(m.codigo)} target="_blank" rel="noreferrer" className="font-semibold text-blue-800 hover:underline">
                      {m.identificacao}
                    </a>
                  ) : (
                    <span className="font-semibold">{m.identificacao}</span>
                  )}
                  <span className="text-gray-500">{m.data?.split('-').reverse().join('/')}</span>
                </div>
                {m.apelido && <p className="font-medium text-gray-800">{m.apelido}</p>}
                <p className="mt-1 line-clamp-3 text-gray-700">{m.ementa}</p>
                <p className="mt-1 text-xs text-gray-500">
                  {PAPEL[m.papel]}
                  {(m.papel === 'coautor' || m.papel === 'outro') && m.primeiroAutor && ` · 1º da lista: ${m.primeiroAutor}`}
                  {m.situacao && ` · ${m.situacao}`}
                  {m.documento && (
                    <>
                      {' · '}
                      <a href={m.documento} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                        texto original
                      </a>
                    </>
                  )}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  )
}
