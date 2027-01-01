'use client'

import { useRouter } from 'next/navigation'

interface Props {
  ano: number
  anos: number[]
  uf: string | null
  ufs: string[]
  partido: string | null
  partidos: string[]
}

export default function Filtros({ ano, anos, uf, ufs, partido, partidos }: Props) {
  const router = useRouter()

  function mudar(chave: 'ano' | 'uf' | 'partido', valor: string) {
    const params = new URLSearchParams({ ano: String(ano) })
    if (uf) params.set('uf', uf)
    if (partido) params.set('partido', partido)
    if (valor) params.set(chave, valor)
    else params.delete(chave)
    router.push(`/?${params}`, { scroll: false })
  }

  const classe = 'rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm'
  return (
    <div className="flex flex-wrap gap-3 text-sm text-gray-600">
      <label className="flex items-center gap-2">
        Ano
        <select className={classe} value={ano} onChange={(e) => mudar('ano', e.target.value)}>
          {anos.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        UF
        <select className={classe} value={uf ?? ''} onChange={(e) => mudar('uf', e.target.value)}>
          <option value="">Todas</option>
          {/* um filtro da URL sem ninguém no ano continua visível, para poder ser desfeito */}
          {uf && !ufs.includes(uf) && <option value={uf}>{uf}</option>}
          {ufs.map((u) => (
            <option key={u} value={u}>{u}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-2">
        Partido
        <select className={classe} value={partido ?? ''} onChange={(e) => mudar('partido', e.target.value)}>
          <option value="">Todos</option>
          {partido && !partidos.includes(partido) && <option value={partido}>{partido}</option>}
          {partidos.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </label>
    </div>
  )
}
