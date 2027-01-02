import type { Escritorio } from '@/lib/escritorios'

/** `null`: a fonte falhou. Lista vazia: o nome não apareceu nela, o que não prova que não há escritório. */
export default function Escritorios({ escritorios }: { escritorios: Escritorio[] | null }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold text-gray-800">Escritórios de apoio no estado</h2>
      {!escritorios ? (
        <p className="text-sm text-gray-600">Escritórios de apoio temporariamente indisponíveis.</p>
      ) : escritorios.length === 0 ? (
        <p className="text-sm text-gray-600">Não encontramos escritório de apoio com este nome na lista do Senado.</p>
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {escritorios.map((e, i) => (
            <li key={i} className="rounded-lg border border-gray-200 bg-white p-4 text-sm">
              <p className="font-medium text-gray-800">{e.nome}</p>
              <p className="text-gray-600">{e.endereco ?? 'Endereço não informado'}</p>
              <p className="text-gray-600">{e.telefone ?? 'Telefone não informado'}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
