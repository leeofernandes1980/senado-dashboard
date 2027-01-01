// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import Home from './page'

afterEach(cleanup)

describe('página inicial', () => {
  it('se identifica e avisa que não é um site oficial', () => {
    render(<Home />)
    expect(screen.getByRole('heading', { name: 'Senado Dashboard' })).toBeTruthy()
    expect(screen.getByText(/sem vínculo com o Senado Federal/)).toBeTruthy()
  })
})
