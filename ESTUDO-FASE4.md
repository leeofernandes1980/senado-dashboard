# Estudo: votações, matérias e notas fiscais

Testes contra as APIs reais em 01/01/2027. Nenhum código foi alterado.

## 1. Votações nominais

Endpoint: `https://legis.senado.leg.br/dadosabertos/votacao`

| Ano da sessão | Votações | Abertas (com o voto de cada um) | Tamanho |
|---|---|---|---|
| 2019 | 133 | 61 | 2,4 MB |
| 2020 | 193 | 123 | 3,6 MB |
| 2021 | 225 | 137 | 4,1 MB |
| 2022 | 169 | 82 | 3,0 MB |
| 2023 | 141 | 50 | 2,5 MB |
| 2024 | 95 | 58 | 1,7 MB |
| 2025 | 128 | 56 | 2,3 MB |
| 2026 | 88 | 48 | 1,6 MB |

- Cada votação traz ementa, identificação da matéria, resultado, totais e o voto de cada senador com partido e UF da época.
- **Cuidado:** o parâmetro `ano` é o ano da matéria, não o da sessão. Para listar as sessões de um ano, usar `dataInicio` e `dataFim`.
- **Correção:** a API não envia os totais (Sim, Não, Abstenção) das votações abertas, só das secretas. Nas abertas eles são contados nos votos. A versão anterior deste estudo dizia que os totais batiam, mas não havia total para comparar.
- Nas secretas, o voto aparece como "Votou": não há como saber a posição.
- Além de Sim, Não e Abstenção há: presente sem registrar voto, obstrução, atividade parlamentar, missão, licenças e não compareceu. Licença e missão não devem ser contadas como falta.
- Os arquivos passam ou chegam perto do limite de 2 MB do cache do Next: gerar snapshot, como na CEAPS.

## 2. Matérias

Endpoint: `https://legis.senado.leg.br/dadosabertos/processo`

- Filtros por sigla, ano, autor e tramitação. Cada item traz ementa, autoria, situação e o link do documento.
- Volume: 4.010 processos apresentados em 2026 (3,5 MB); 706 são PL e 20 são PEC.
- Por autor é leve (46 itens, 54 KB, para um senador em 2025): dá para consultar ao vivo no perfil.
- O texto `autoria` às vezes vem incompleto: o senador pode não aparecer nele e constar como autor no registro detalhado (`/processo/{id}`). Ele serve só para identificar o primeiro signatário.
- A autoria inclui coautoria. Uma PEC lista dezenas de assinaturas, e a tela precisa deixar isso claro.

**Não usar** (marcados como obsoletos, com desligamento previsto para 01/02/2026, embora ainda respondam): `/senador/{codigo}/votacoes`, `/senador/{codigo}/autorias`, `/materia/{codigo}`, `/plenario/lista/votacao/...`.

## 3. Notas fiscais

O portal de transparência publica o documento digitalizado:

`https://www6g.senado.leg.br/transparencia/sen/download/ceaps/documento/{id − 2000000}`

em que `id` é o do lançamento na API de dados abertos.

- A regra bateu em 76 de 76 lançamentos, de 4 combinações de senador e ano (2019 a 2025).
- **Ela não é documentada.** O Senado pode mudá-la sem aviso.
- Nem todo lançamento tem arquivo: em uma amostra de 64, 9 responderam vazio (4 deles em 2019).
- Medição maior (80 lançamentos por ano, 2019 a 2026): 89% têm arquivo. Em 2019 são 65%; em aluguel de imóveis, 72%; em faturas, 66%.
- Em 13 lançamentos vazios conferidos no portal, a própria página oficial não mostrava link.
- O arquivo é o original do Senado e pode mostrar CPF e nomes de passageiros.

## 4. Proposta

| Ordem | Item | Conteúdo |
|---|---|---|
| 3.1 | Notas no perfil | Lista de lançamentos (data, fornecedor, tipo, valor) com link para a nota no portal. Sem `detalhamento` e sem CPF na nossa tela. Quando não houver arquivo, mostrar aviso. |
| 4a | Votações | Lista por ano, resultado, voto de cada senador e, no perfil, como votou. |
| 4b | Matérias no perfil | Autoria e coautoria, consultadas ao vivo. |
| Fora | Busca geral de matérias | Volume alto e pouco ganho sobre o site oficial. |
