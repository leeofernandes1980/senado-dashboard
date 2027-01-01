import Form from 'next/form'
import Link from 'next/link'
import BotaoBuscar from '@/components/proposicoes/BotaoBuscar'
import { paginaDaMateria, PRIMEIRO_ANO } from '@/lib/materias/materias'
import { buscarProposicoes, consulta, lerFiltros, paginar, resumirAutoria, TIPOS, TODOS } from '@/lib/proposicoes/busca'

export const metadata = { title: 'Proposições · Senado Dashboard' }

const campo = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm'

export default async function Proposicoes({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}) {
  const anoAtual = new Date().getFullYear()
  const filtros = lerFiltros(await searchParams, anoAtual)
  const anos = Array.from({ length: anoAtual - PRIMEIRO_ANO + 1 }, (_, i) => anoAtual - i)

  let ano = filtros.ano ?? anoAtual
  let resultado = await buscarProposicoes(consulta(filtros, ano))
  // Sem ano pedido e nada no ano corrente, procura no anterior
  if (filtros.ano === null && !filtros.referencia && resultado?.length === 0) {
    ano = anoAtual - 1
    resultado = await buscarProposicoes(consulta(filtros, ano))
  }
  const { atual, paginas, itens } = paginar(resultado ?? [], filtros.pagina)

  const pagina = (n: number) => {
    const q = new URLSearchParams({ tipo: filtros.tipo, ano: String(ano), pagina: String(n) })
    if (filtros.tema) q.set('tema', filtros.tema)
    if (filtros.autor) q.set('autor', filtros.autor)
    return `/proposicoes?${q}`
  }

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-4 sm:p-8">
      <h1 className="text-lg font-semibold text-gray-800">Proposições legislativas</h1>

      {/* A chave recria os campos quando o endereço muda (voltar do navegador) */}
      <Form
        key={`${filtros.tipo}|${ano}|${filtros.tema}|${filtros.autor}`}
        action="/proposicoes"
        className="grid items-end gap-3 rounded-lg border border-gray-200 bg-white p-4 sm:grid-cols-2"
      >
        <label className="text-xs font-medium text-gray-700">
          Tipo
          <select name="tipo" defaultValue={filtros.tipo} className={campo}>
            <option value={TODOS}>Todos os tipos</option>
            {TIPOS.map(([sigla, nome]) => (
              <option key={sigla} value={sigla}>{sigla} — {nome}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-gray-700">
          Ano
          <select name="ano" defaultValue={ano} className={campo}>
            {anos.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </label>
        <label className="text-xs font-medium text-gray-700">
          Tema ou referência
          <input name="tema" defaultValue={filtros.tema} maxLength={100} placeholder="Ex.: autismo, PL 2338/2023" className={campo} />
        </label>
        <label className="text-xs font-medium text-gray-700">
          Autor
          <input name="autor" defaultValue={filtros.autor} maxLength={100} placeholder="Nome ou parte do nome" className={campo} />
        </label>
        <div className="flex items-center gap-4 sm:col-span-2">
          <BotaoBuscar />
          <Link href="/proposicoes" className="text-sm text-blue-700 hover:underline">Limpar</Link>
        </div>
      </Form>

      <p className="text-xs text-gray-500">
        A busca por tema usa as palavras-chave do Senado e só casa palavras inteiras: experimente o singular e o plural.
        {filtros.referencia && ' Na busca por referência, os filtros de tipo, ano e autor são ignorados.'}
      </p>

      {!resultado ? (
        <p className="py-10 text-center">A busca está temporariamente indisponível. Tente novamente.</p>
      ) : resultado.length === 0 ? (
        <p className="py-10 text-center text-gray-600">Nenhuma proposição encontrada com os filtros selecionados.</p>
      ) : (
        <>
          <p className="text-sm text-gray-600" role="status">
            {resultado.length} {resultado.length === 1 ? 'proposição' : 'proposições'}
            {!filtros.referencia && ` de ${ano}`}
          </p>
          <ul className="space-y-3">
            {itens.map((p) => (
              <li key={p.id} className="rounded-lg border border-gray-200 bg-white p-3 text-sm">
                <div className="flex flex-wrap justify-between gap-2">
                  {p.codigo ? (
                    <a href={paginaDaMateria(p.codigo)} target="_blank" rel="noreferrer" className="font-semibold text-blue-800 hover:underline">
                      {p.identificacao}
                    </a>
                  ) : (
                    <span className="font-semibold">{p.identificacao}</span>
                  )}
                  <span className="text-gray-500">{p.data?.split('-').reverse().join('/')}</span>
                </div>
                {p.apelido && <p className="font-medium text-gray-800">{p.apelido}</p>}
                <p className="mt-1 line-clamp-3 text-gray-700">{p.ementa}</p>
                {p.autoria && <p className="mt-1 text-xs text-gray-600">{resumirAutoria(p.autoria)}</p>}
                <p className="text-xs text-gray-500">
                  {p.situacao}
                  {p.documento && (
                    <>
                      {p.situacao && ' · '}
                      <a href={p.documento} target="_blank" rel="noreferrer" className="text-blue-700 hover:underline">
                        texto original
                      </a>
                    </>
                  )}
                </p>
              </li>
            ))}
          </ul>
          {paginas > 1 && (
            <nav className="flex items-center justify-between text-sm" aria-label="Páginas">
              {atual > 1 ? <Link href={pagina(atual - 1)} className="text-blue-700 hover:underline">← Anterior</Link> : <span />}
              <span className="text-gray-600">Página {atual} de {paginas}</span>
              {atual < paginas ? <Link href={pagina(atual + 1)} className="text-blue-700 hover:underline">Próxima →</Link> : <span />}
            </nav>
          )}
        </>
      )}
    </main>
  )
}
