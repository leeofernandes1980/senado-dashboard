import type { Metadata } from 'next'
import Link from 'next/link'
import './globals.css'

export const metadata: Metadata = {
  title: 'Senado Dashboard',
  description: 'Visualização de dados abertos do Senado Federal. Projeto independente, sem vínculo com o Senado.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>
        <header className="mx-auto max-w-4xl px-4 pt-4 sm:px-8 sm:pt-8">
          <p className="text-2xl font-bold text-gray-800">Senado Dashboard</p>
          <p className="text-sm text-gray-600">Projeto independente, sem vínculo com o Senado Federal.</p>
          <nav className="mt-3 flex flex-wrap gap-4 border-b border-gray-200 pb-2 text-sm font-medium text-blue-700">
            <Link href="/">Ranking</Link>
            <Link href="/senadores">Senadores em exercício</Link>
            <Link href="/votacoes">Votações</Link>
            <Link href="/proposicoes">Proposições</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  )
}
