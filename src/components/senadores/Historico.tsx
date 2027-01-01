import type { Perfil } from '@/lib/senado'

const data = (iso: string) => iso.split('-').reverse().join('/')

export default function Historico({ perfil }: { perfil: Perfil }) {
  return (
    <div className="grid gap-6 text-sm sm:grid-cols-2">
      <section className="space-y-2">
        <h2 className="font-semibold text-gray-800">Mandatos e exercício</h2>
        <ul className="space-y-3">
          {perfil.mandatos.map((m) => (
            <li key={`${m.inicio}-${m.uf}`} className="rounded-lg border border-gray-200 bg-white p-3">
              <p className="font-medium">
                {m.participacao} · {m.uf} · {data(m.inicio)} a {data(m.fim)}
              </p>
              <ul className="mt-1 text-gray-600">
                {m.exercicios.map((e) => (
                  <li key={e.inicio}>
                    {data(e.inicio)} a {e.fim ? data(e.fim) : 'hoje'}
                    {e.motivo && ` (${e.motivo})`}
                  </li>
                ))}
                {m.exercicios.length === 0 && <li>Sem período de exercício registrado.</li>}
              </ul>
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="font-semibold text-gray-800">Partidos</h2>
        <ul className="rounded-lg border border-gray-200 bg-white p-3 text-gray-700">
          {perfil.partidos.map((p) => (
            <li key={`${p.sigla}-${p.inicio}`}>
              <strong>{p.sigla}</strong>: desde {data(p.inicio)}
              {p.fim && ` até ${data(p.fim)}`}
            </li>
          ))}
          {perfil.partidos.length === 0 && <li>Sem filiação registrada.</li>}
        </ul>
      </section>
    </div>
  )
}
