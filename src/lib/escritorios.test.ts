import { describe, expect, it } from 'vitest'
import { escritoriosDoSenador, lerEscritorios } from './escritorios'

const linha = (nome: string | null, estado: string, endereco: string | null, telefone: string | null = null) => ({
  parlamentar: { nome, estado },
  setor: { nome: 'Escritório de Apoio nº 1', endereco, telefone },
})
const lista = lerEscritorios({
  data: [
    linha('ALAN RICK', 'AC', 'RUA A, 1', '(68) 0000-0000'),
    linha('ALAN RICK', 'AC', 'RUA B, 2'),
    linha('NELSINHO TRAD FILHO', 'MS', 'RUA C, 3'),
    linha('EDUARDO GOMES', 'TO', null, null),
    linha(null, 'SP', 'RUA D, 4'),
  ],
})

describe('escritórios de apoio', () => {
  it('casa o nome sem depender de acento ou caixa, na mesma UF', () => {
    expect(escritoriosDoSenador(lista, 'Alan Rick', 'AC')).toEqual([
      { nome: 'Escritório de Apoio nº 1', endereco: 'RUA A, 1', telefone: '(68) 0000-0000' },
      { nome: 'Escritório de Apoio nº 1', endereco: 'RUA B, 2', telefone: null },
    ])
    expect(escritoriosDoSenador(lista, 'Alan Rick', 'SP')).toEqual([])
  })

  it('aceita o sufixo de família que só a lista traz', () => {
    expect(escritoriosDoSenador(lista, 'Nelsinho Trad', 'MS').map((e) => e.endereco)).toEqual(['RUA C, 3'])
  })

  it('não casa por começo de nome', () => {
    expect(escritoriosDoSenador(lista, 'Alan', 'AC')).toEqual([])
  })

  it('ignora linha sem nome e registro sem endereço nem telefone', () => {
    expect(lista).toHaveLength(3)
  })

  it('recusa formato inesperado ou lista vazia', () => {
    expect(() => lerEscritorios({ data: [] })).toThrow()
    expect(() => lerEscritorios({ erro: true })).toThrow()
  })
})
