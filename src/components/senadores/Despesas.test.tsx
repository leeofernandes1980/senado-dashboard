// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Despesas from './Despesas'

afterEach(cleanup)

const endereco = '/senadores/1/notas?ano=2026'
const link = () => screen.getByRole('link', { name: 'Ver todos os lançamentos e notas' })

describe('Despesas', () => {
  it('mantém o link das notas quando o detalhamento está indisponível', () => {
    render(<Despesas enderecoNotas={endereco} porTipo={{ Passagens: 10 }} detalhe={null} />)
    expect(screen.getByText(/Detalhamento temporariamente indisponível/)).toBeDefined()
    expect(link().getAttribute('href')).toBe(endereco)
  })

  it('mostra o link uma vez só com o detalhamento', () => {
    render(
      <Despesas enderecoNotas={endereco} porTipo={{ Passagens: 10 }} detalhe={{ porMes: [10], fornecedores: [] }} />
    )
    expect(link().getAttribute('href')).toBe(endereco)
  })
})
