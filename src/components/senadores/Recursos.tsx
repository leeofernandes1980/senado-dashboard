import { formatarData, formatarMoeda } from '@/lib/ceaps/leitura'
import type { SituacaoDosRecursos } from '@/lib/recursos/leitura'

const usou = (v: boolean) => (v ? 'utilizou' : 'não utilizou')
const caixa = 'rounded-lg border border-gray-200 bg-white p-4 text-sm'

/** Recursos além da CEAPS, em bloco separado: não somam no total nem no ranking. */
export default function Recursos({ ano, situacao }: { ano: number; situacao: SituacaoDosRecursos }) {
  return (
    <section className="space-y-2">
      <h2 className="font-semibold text-gray-800">Outros recursos em {ano}</h2>
      {situacao.estado === 'indisponivel' ? (
        <p className="text-sm text-gray-600">Outros recursos temporariamente indisponíveis.</p>
      ) : situacao.estado === 'sem-dados' ? (
        <p className="text-sm text-gray-600">
          Sem dados de outros recursos para este senador em {ano}. O Senado deixa de informá-los para quem sai do
          exercício.
        </p>
      ) : (
        <Dados recursos={situacao.recursos} />
      )}
    </section>
  )
}

function Dados({ recursos: r }: { recursos: Extract<SituacaoDosRecursos, { estado: 'ok' }>['recursos'] }) {
  return (
    <>
      <p className="text-xs text-gray-500">
        Não entram no total da CEAPS nem no ranking.
        {r.atualizadoEm && ` Informado pelo Senado até ${formatarData(r.atualizadoEm)}.`}
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className={`${caixa} sm:col-span-2`}>
          <h3 className="font-medium text-gray-800">Gastos fora da cota</h3>
          {r.foraDaCota.length === 0 ? (
            <p className="text-gray-600">Nenhum valor informado.</p>
          ) : (
            <ul className="mt-1 space-y-1">
              {r.foraDaCota.map((g) => (
                <li key={g.recurso} className="flex justify-between gap-3">
                  <span>{g.recurso}</span>
                  <span className="whitespace-nowrap">{formatarMoeda(g.valor)}</span>
                </li>
              ))}
              <li className="flex justify-between gap-3 border-t border-gray-100 pt-1 font-medium">
                <span>Total</span>
                <span className="whitespace-nowrap">{formatarMoeda(r.totalForaDaCota)}</span>
              </li>
            </ul>
          )}
        </div>
        <div className={caixa}>
          <h3 className="font-medium text-gray-800">Moradia</h3>
          <p>Auxílio-moradia: {usou(r.auxilioMoradia)}</p>
          <p>Imóvel funcional: {usou(r.imovelFuncional)}</p>
        </div>
        <div className={caixa}>
          <h3 className="font-medium text-gray-800">Equipe</h3>
          {r.equipe.length === 0 ? (
            <p className="text-gray-600">Não informada.</p>
          ) : (
            r.equipe.map((e) => (
              <p key={e.local}>
                {e.local}: <strong>{e.quantidade}</strong>
                <span className="block text-xs text-gray-500">
                  {e.vinculos.map((v) => `${v.vinculo}: ${v.quantidade}`).join(' · ')}
                </span>
              </p>
            ))
          )}
          <p className="mt-1 text-xs text-gray-500">Quantidade de pessoas; o Senado não informa a data de referência.</p>
        </div>
      </div>
    </>
  )
}
