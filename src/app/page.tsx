export default function Home() {
  return (
    <main className="mx-auto max-w-2xl space-y-3 p-8">
      <h1 className="text-2xl font-bold">Senado Dashboard</h1>
      <p>Em construção: visualização das despesas da cota dos senadores (CEAPS).</p>
      <p className="text-sm text-gray-600">
        Projeto independente, sem vínculo com o Senado Federal. Fonte dos dados:{' '}
        <a className="text-blue-600 underline" href="https://www12.senado.leg.br/dados-abertos">
          Dados Abertos do Senado
        </a>
        .
      </p>
    </main>
  )
}
