// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

import { desatualizado, filtrar } from '@/lib/ceaps/leitura'
import type { SenadorSnapshot, SnapshotCeaps } from '@/lib/ceaps/snapshot'
import Ranking from './Ranking'

const senador = (id: number, uf: string, partido: string | null, total: number): SenadorSnapshot => ({
  id, nome: `Senador ${id}`, uf, partido, total, foto: '', lancamentos: 1, porTipo: {},
})
const senadores = [senador(1, 'AM', 'AAA', 300), senador(2, 'SP', 'BBB', 200), senador(3, 'AM', null, 100.5)]
const snapshot = (ano: number) =>
  ({ versao: 1, ano, geradoEm: '2027-01-01T18:00:00Z', senadores }) as unknown as SnapshotCeaps

const publicar = (anos: number[]) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      if (url.endsWith('/index.json')) return { ok: true, json: async () => ({ anos }) }
      const ano = Number(url.match(/(\d{4})\.json$/)?.[1])
      return { ok: anos.includes(ano), json: async () => snapshot(ano) }
    })
  )

const abrir = async (anoPedido: number | null = null, uf: string | null = null, partido: string | null = null) =>
  render(await Ranking({ anoPedido, uf, partido }))
const nomes = () => screen.queryAllByText(/^Senador \d$/).map((e) => e.textContent)
const anoSelecionado = () => (screen.getByRole('combobox', { name: 'Ano' }) as HTMLSelectElement).value

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2027-01-02T12:00:00Z'))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('Ranking', () => {
  it('abre no último ano publicado, com o ano corrente na lista', async () => {
    publicar([2026, 2025])
    await abrir()
    expect(anoSelecionado()).toBe('2026')
    expect(screen.getByRole('option', { name: '2027' })).toBeTruthy()
    expect(nomes()).toEqual(['Senador 1', 'Senador 2', 'Senador 3'])
    expect(screen.getByText('R$ 600,50')).toBeTruthy()
  })

  it('filtra por UF e partido e recalcula a soma', async () => {
    publicar([2026])
    await abrir(2026, 'AM', 'Sem informação')
    expect(nomes()).toEqual(['Senador 3'])
  })

  it('avisa quando o filtro não tem ninguém e quando o ano não tem dados', async () => {
    publicar([2026])
    await abrir(2026, 'RR')
    expect(screen.getByText('Nenhum senador com esses filtros.')).toBeTruthy()
    cleanup()
    await abrir(2027)
    expect(screen.getByText(/Ainda não há despesas publicadas para 2027/)).toBeTruthy()
  })

  it('mostra indisponível se o índice não puder ser lido', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('rede') }))
    await abrir()
    expect(screen.getByText('Ranking temporariamente indisponível.')).toBeTruthy()
  })
})

describe('leitura', () => {
  it('numera as posições dentro do filtro', () => {
    expect(filtrar(senadores, { uf: 'AM', partido: null }).map((l) => [l.id, l.posicao])).toEqual([[1, 1], [3, 2]])
  })

  it('tolera 3 dias nos anos recentes e 40 nos antigos', () => {
    const depois = new Date('2027-01-11T18:00:00Z')
    expect(desatualizado(snapshot(2026), 2027, depois)).toBe(true)
    expect(desatualizado(snapshot(2025), 2027, depois)).toBe(false)
  })
})
