# Senado Dashboard: análise da CEAPS e plano por fases

Análise feita em 01/01/2027, antes do início do código.

## 1. Fontes

| Dado | Endpoint |
|---|---|
| Despesas CEAPS (um ano por chamada) | `https://adm.senado.gov.br/adm-dadosabertos/api/v1/senadores/despesas_ceaps/{ano}` |
| Senadores em exercício (partido, UF, foto) | `https://legis.senado.leg.br/dadosabertos/senador/lista/atual` |
| Senadores de uma legislatura | `https://legis.senado.leg.br/dadosabertos/senador/lista/legislatura/{n}` |
| Mandatos, períodos de exercício, partidos | `https://legis.senado.leg.br/dadosabertos/senador/{codigo}/mandatos` |

- Sem chave de acesso. Pedir JSON com `Accept: application/json`.
- A API legislativa limita a 10 requisições por segundo (429) e pode responder 503.
- Campos da despesa: `id`, `tipoDocumento`, `ano`, `mes`, `codSenador`, `nomeSenador`, `tipoDespesa`, `cpfCnpj`, `fornecedor`, `documento`, `data`, `detalhamento`, `valorReembolsado`.

## 2. O que os dados mostram

| Ano | Lançamentos | Total (R$) | Senadores com despesa | Negativos | Soma dos negativos (R$) |
|---|---|---|---|---|---|
| 2019 | 21.634 | 25.247.728,61 | 127 | 0 | 0,00 |
| 2020 | 14.088 | 20.414.601,90 | 84 | 0 | 0,00 |
| 2021 | 16.827 | 25.020.323,84 | 86 | 0 | 0,00 |
| 2022 | 16.804 | 27.323.307,63 | 97 | 0 | 0,00 |
| 2023 | 18.827 | 29.022.852,77 | 101 | 74 | -63.118,50 |
| 2024 | 21.488 | 32.175.948,16 | 88 | 115 | -114.323,19 |
| 2025 | 23.937 | 37.192.064,48 | 83 | 201 | -260.587,76 |
| 2026 | 19.501 | 33.210.890,59 | 91 | 93 | -150.581,58 |
| 2027 | 0 | | | | |

**Consistência**
- 2026: a API e o CSV do portal de transparência batem em todos os 19.501 ids e valores. É provável que venham da mesma base, então isso não é uma conferência independente.
- Nenhum `id` repetido e nenhum lançamento sem código de senador, de 2019 a 2026.

**Negativos**
- Aparecem a partir de 2023, quase todos em passagens (429 de 483).
- Em 2026, 70 dos 93 têm um lançamento positivo do mesmo senador com o mesmo número de documento. Hipótese: são estornos.
- Regra proposta: somar com o sinal que vem da API. Não repetir a correção de sinal usada na Câmara.

**Repetições**
- Há lançamentos com conteúdo igual e `id` diferente (48 a 81 por ano). Em 2026 são 67, somando R$ 25.813,69 além da primeira ocorrência.
- Regra proposta: somar todos e não deduplicar sem confirmação do Senado. Registrar a contagem no log.

**Suplentes**
- Há 81 cadeiras, mas 91 senadores com despesa em 2026, por causa das substituições no mandato.
- Em 2023 e 2026, todos os códigos com despesa aparecem nas listas das legislaturas do ano. Em 2019, 2 aparecem apenas em outra legislatura (entre 55 e 58).
- Os períodos de exercício só vêm no endpoint de mandatos, um senador por chamada.

**Tipo vazio**
- De 2023 a 2026 há 360 lançamentos com `tipoDespesa` nulo. Entram na soma como "Não informado".

**Datas**
- `ano` e `mes` são a competência. A data do documento pode ser de outro ano (105 casos em 2026). Agrupar por `ano`.
- 2026 ainda pode receber lançamentos: dezembro tem 557, contra cerca de 1.400 em outubro e novembro.

**Tamanho**
- De 6 a 10 MB por ano, acima do limite de 2 MB do cache de `fetch` do Next. As páginas devem ler um resumo gerado antes (snapshot), não a API.

## 3. Arquitetura

- Repositório próprio, com o mesmo stack do camara-dashboard (Next.js, Vitest, Vercel).
- GitHub Actions gera JSON agregado por ano e grava em uma branch `dados-ceaps`.
- Reaproveitar: layout, tratamento de erros, repetição de requisições, workflow de snapshot, gitleaks.

## 4. Fases

Uma branch por item. Você testa localmente antes do push.

### Fase 0: base
- Criar o repositório, o projeto, o CI e o gitleaks.
- **Pronto quando:** uma página vazia estiver publicada e o CI verde.

### Fase 1: snapshot da CEAPS
- Script que baixa o ano, soma em centavos por senador e por tipo e grava o JSON.
- Travas: soma zero, queda brusca em relação ao snapshot anterior, senador sem cadastro.
- Ano corrente vazio em janeiro e fevereiro não é erro.
- Conferir alguns totais por senador na página de transparência do Senado.
- **Pronto quando:** 2019 a 2026 estiverem gerados e os totais baterem com a tabela acima (ou a diferença for explicada).

### Fase 2: ranking
- Ranking anual com seletor de ano, UF e partido; fonte e data de atualização.
- Aviso de que os valores não indicam irregularidade.
- **Pronto quando:** publicado em produção.

### Fase 3: senadores e perfil
- Lista dos senadores em exercício e perfil com despesas por mês, tipo e fornecedor.
- Mandato, períodos de exercício (titular ou suplente) e histórico de partido.
- Decidir como exibir CPF de fornecedor pessoa física e nomes de passageiros no `detalhamento`.
- **Pronto quando:** o total do perfil for igual ao do ranking.

### Fase 4: votações e matérias
- Votações nominais do plenário e o voto de cada senador; matérias em tramitação.
- Estudar esses endpoints antes de planejar as telas.

### Fase 5: extras
- Auxílio-moradia, escritórios de apoio, remunerações.

## 5. Prazo externo: 1º de fevereiro de 2027

Começa a nova legislatura (58), com dois terços das cadeiras disputadas em 2026. A lista de senadores em exercício muda nesse dia. Guardar partido e UF por legislatura no snapshot, para anos antigos não mudarem.

Ensaio em 02/01/2027 com a lista da legislatura 58 da API:

- UF e cadastro saíram para os 249 nomes (em exercício hoje ou na 58).
- 39 dos 67 titulares listados não têm filiação em `/senador/{id}/mandatos`, mas têm sigla na lista. No ano corrente o snapshot usa a sigla da lista de senadores em exercício.
- Conferir depois da posse: total em exercício, partidos no ranking de 2027 e o perfil de quem saiu.
- Conferir em dezembro de 2027: quando 2027 deixar de ser o ano corrente, quem continuar sem filiação em `/mandatos` volta a aparecer como "Sem informação".

## 6. Pontos em aberto

1. Nome e repositório: `senado-dashboard`, público (decidido em 01/01/2027).
2. Exibir ou omitir `detalhamento`, que traz nomes de passageiros.
3. Perguntar ao Senado o que são as repetições e os negativos.
