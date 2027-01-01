import { describe, expect, it } from 'vitest'
import { consulta, lerFiltros, lerProposicoes, lerReferencia, paginar, resumirAutoria } from './busca'

describe('lerReferencia', () => {
  it('reconhece tipo, número e ano', () => {
    expect(lerReferencia('PL 2338/2023')).toEqual({ sigla: 'PL', numero: 2338, ano: 2023 })
    expect(lerReferencia(' pec nº 1 / 2025 ')).toEqual({ sigla: 'PEC', numero: 1, ano: 2025 })
  })

  it('trata o resto como tema', () => {
    expect(lerReferencia('autismo')).toBeNull()
    expect(lerReferencia('lei 14.133 de 2021')).toBeNull()
  })
})

describe('lerFiltros e consulta', () => {
  it('abre em PL e descarta valores desconhecidos', () => {
    const f = lerFiltros({ tipo: 'XYZ', ano: '1990', pagina: '-2', tema: ['a', 'b'] }, 2027)
    expect(f).toMatchObject({ tipo: 'PL', ano: null, pagina: 1, tema: '' })
  })

  it('combina os filtros, sem a sigla em "todos"', () => {
    const f = lerFiltros({ tipo: 'todos', ano: '2025', tema: 'autismo', autor: 'paim' }, 2027)
    expect(consulta(f, 2025).toString()).toBe('ano=2025&termo=autismo&autor=paim')
  })

  it('na referência exata ignora tipo, ano e autor', () => {
    const f = lerFiltros({ tipo: 'PEC', ano: '2026', tema: 'PL 2338/2023', autor: 'paim' }, 2027)
    expect(consulta(f, 2026).toString()).toBe('sigla=PL&numero=2338&ano=2023')
  })

  it('não deixa o tema criar outros parâmetros', () => {
    const f = lerFiltros({ tema: 'a&numero=1' }, 2027)
    expect(consulta(f, 2026).get('numero')).toBeNull()
  })
})

describe('resultados', () => {
  it('ordena por data e recusa formato inesperado', () => {
    const lista = lerProposicoes([
      { id: 1, identificacao: 'PL 1/2025', dataApresentacao: '2025-01-01' },
      { id: 2, identificacao: 'PL 2/2025', dataApresentacao: '2025-02-01', urlDocumento: 'javascript:x' },
    ])
    expect(lista.map((p) => p.id)).toEqual([2, 1])
    expect(lista[0].documento).toBeNull()
    expect(() => lerProposicoes({})).toThrow()
  })

  it('resume autorias longas', () => {
    expect(resumirAutoria('A, B')).toBe('A, B')
    expect(resumirAutoria('A, B, C')).toBe('A e mais 2')
  })

  it('pagina e limita a página pedida', () => {
    const p = paginar(Array.from({ length: 45 }, (_, i) => i), 9)
    expect(p).toMatchObject({ atual: 3, paginas: 3 })
    expect(p.itens).toHaveLength(5)
    expect(paginar([], 1)).toMatchObject({ atual: 1, paginas: 1 })
  })
})
