'use client'

import { useFormStatus } from 'react-dom'

export default function BotaoBuscar() {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
    >
      {pending ? 'Buscando…' : 'Buscar'}
    </button>
  )
}
