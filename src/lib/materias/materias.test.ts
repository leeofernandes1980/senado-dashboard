import { describe, expect, it } from 'vitest'
import { contarPorSigla, lerMaterias, papelDoSenador } from './materias'

describe('papelDoSenador', () => {
  it('distingue primeiro signatário e coautor', () => {
    expect(papelDoSenador('Senador Alan Rick (UNIÃO/AC)', 'Alan Rick')).toBe('primeiro')
    expect(papelDoSenador('Senador Alan Rick (UNIÃO/AC), Senador Paulo Paim (PT/RS)', 'Alan Rick')).toBe('primeiro')
    expect(papelDoSenador('Senador Paulo Paim (PT/RS), Senador Alan Rick (UNIÃO/AC)', 'Alan Rick')).toBe('coautor')
  })

  it('não afirma autoria única quando o texto cita um nome só', () => {
    // A matéria também é de Alan Rick: a API omitiu o coautor no texto
    expect(papelDoSenador('Senador Efraim Filho (UNIÃO/PB)', 'Efraim Filho')).toBe('primeiro')
  })

  it('é coautor quando o texto da API omite o nome', () => {
    expect(papelDoSenador('Senador Efraim Filho (UNIÃO/PB)', 'Alan Rick')).toBe('coautor')
  })

  it('reconhece líder de partido e "e outros"', () => {
    expect(papelDoSenador('Líder do PL Carlos Portinho (PL/)', 'Carlos Portinho')).toBe('primeiro')
    expect(papelDoSenador('Senador Izalci Lucas (PSDB/DF) e outros.', 'Izalci Lucas')).toBe('primeiro')
  })

  it('não chama de coautoria quando a autoria é de um órgão', () => {
    expect(papelDoSenador('Presidência da República', 'Alan Rick')).toBe('outro')
    expect(papelDoSenador('Câmara dos Deputados', 'Beto Faro')).toBe('outro')
  })
})

describe('lerMaterias', () => {
  const api = [
    { id: 1, identificacao: 'RQS 19/2025', dataApresentacao: '2025-01-10', urlDocumento: 'javascript:alert(1)' },
    { id: 2, identificacao: 'PEC 1/2025', dataApresentacao: '2025-03-01', codigoMateria: 9 },
    { id: 3, identificacao: 'RQS 20/2025', dataApresentacao: '2025-02-01' },
  ]

  it('ordena da mais recente para a mais antiga e conta por sigla', () => {
    const materias = lerMaterias(api, 'Alan Rick')
    expect(materias.map((m) => m.id)).toEqual([2, 3, 1])
    expect(contarPorSigla(materias)).toEqual([['RQS', 2], ['PEC', 1]])
  })

  it('descarta endereço de documento que não seja https e recusa formato inesperado', () => {
    expect(lerMaterias(api, 'Alan Rick')[2].documento).toBeNull()
    expect(() => lerMaterias({ erro: 'x' }, 'Alan Rick')).toThrow()
  })
})
