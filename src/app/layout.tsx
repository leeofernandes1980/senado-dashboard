import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Senado Dashboard',
  description: 'Visualização de dados abertos do Senado Federal. Projeto independente, sem vínculo com o Senado.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  )
}
