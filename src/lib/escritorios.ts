/** Escritórios de apoio, ao vivo da API administrativa. A lista não tem ano: é a situação de hoje. */
import { comRepeticao, ErroHttp, lerRetryAfter } from './ceaps/repeticao'
import { API_ADM } from './ceaps/snapshot'

export interface Escritorio {
  nome: string
  endereco: string | null
  telefone: string | null
}

export type EscritorioNaLista = Escritorio & { senador: string; uf: string }

const limpo = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

// A lista só identifica o senador pelo nome, em maiúsculas e sem código
const normalizar = (nome: string) =>
  nome.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

export function lerEscritorios(json: unknown): EscritorioNaLista[] {
  const data = (json as { data?: unknown }).data
  if (!Array.isArray(data) || data.length === 0) throw new Error('lista de escritórios vazia ou inesperada')
  return data.flatMap(({ parlamentar, setor }) => {
    const senador = limpo(parlamentar?.nome)
    const endereco = limpo(setor?.endereco)
    const telefone = limpo(setor?.telefone)
    if (!senador || (!endereco && !telefone)) return []
    const nome = limpo(setor?.nome) ?? 'Escritório de apoio'
    return [{ senador, uf: limpo(parlamentar?.estado) ?? '', nome, endereco, telefone }]
  })
}

export function escritoriosDoSenador(lista: EscritorioNaLista[], nome: string, uf: string): Escritorio[] {
  const chave = (n: string) => normalizar(n).replace(/ (filho|neto|junior)$/, '')
  const alvo = chave(nome)
  return lista
    // A lista às vezes acrescenta o sufixo de família ("Nelsinho Trad Filho")
    .filter((e) => e.uf === uf && chave(e.senador) === alvo)
    .map(({ nome, endereco, telefone }) => ({ nome, endereco, telefone }))
}

/** `null` se a API não responder como esperado. */
export async function buscarEscritorios(): Promise<EscritorioNaLista[] | null> {
  try {
    return await comRepeticao(
      async () => {
        const res = await fetch(`${API_ADM}/senadores/escritorios-apoio`, {
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(8_000),
          next: { revalidate: 86_400 },
        })
        if (!res.ok) throw new ErroHttp(res.status, lerRetryAfter(res.headers.get('retry-after')))
        return lerEscritorios(await res.json())
      },
      { tentativas: 2 }
    )
  } catch {
    return null
  }
}
