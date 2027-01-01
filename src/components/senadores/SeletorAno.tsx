'use client'

import { useRouter } from 'next/navigation'

export default function SeletorAno({ id, ano, anos }: { id: number; ano: number; anos: number[] }) {
  const router = useRouter()
  return (
    <label className="flex items-center gap-2 text-sm text-gray-600">
      Ano
      <select
        className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
        value={ano}
        onChange={(e) => router.push(`/senadores/${id}?ano=${e.target.value}`, { scroll: false })}
      >
        {anos.map((a) => (
          <option key={a} value={a}>{a}</option>
        ))}
      </select>
    </label>
  )
}
