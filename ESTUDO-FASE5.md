# Estudo: auxílio-moradia, escritórios de apoio e remunerações

Testes contra as APIs reais em 02/01/2027. Nenhum código foi alterado.

Base: `https://adm.senado.gov.br/adm-dadosabertos/api/v1`

## Urgente: senador fora de exercício some da API

`/senadores/{codigo}/recursos-utilizados` responde **404 para quem não está em exercício**, em qualquer ano. Foi o que aconteceu com os 10 senadores com CEAPS em 2025 que já saíram, e com Major Olimpio e Rodrigo Pacheco.

Em 1º de fevereiro de 2027 muda boa parte da lista em exercício (no ensaio do [PLANO.md](PLANO.md), 54 nomes saem). Tudo indica que o histórico deles deixará de ser consultável nesse dia. **Para tê-lo no site, é preciso gravar um snapshot antes.** Isso é uma inferência pelo comportamento atual; o Senado não documenta a regra.

## 1. Recursos utilizados por senador

`/senadores/{codigo}/recursos-utilizados?ano={ano}`: uma chamada por senador e ano, cerca de 1,6 KB.

| Bloco | Conteúdo |
|---|---|
| `cotas` | total e valor por tipo da CEAPS (7 tipos) |
| `gastosNaoInclusos` | diárias, ressarcimento de passagens em viagem oficial, material, correios, impulsionamento em mídias sociais, passagens (ATC 2/2023) |
| `beneficios` | auxílio-moradia e imóvel funcional: "Utilizou" ou "Não utilizou" |
| `pessoal` | quantidade no gabinete e nos escritórios de apoio, por vínculo. Sem nomes |

Cobertura em 2025: 80 respostas em 91 consultas (senadores com CEAPS no ano mais os em exercício).

- Os 11 erros são 404: os 10 que saíram e 1 que consta em exercício (código 6021).
- 74 dos 80 têm dados de equipe e de gastos fora da cota.

**O que a fase acrescenta:** os gastos fora da cota são relevantes. Em dois senadores conferidos, foram de 4% a 46% do valor da cota, conforme o ano.

Cuidados:

- **A cota daqui não substitui a nossa.** Ela omite os lançamentos sem `tipoDespesa`, que somamos como "Não informado". Em 2025, 67 totais bateram e 6 diferiram; nos 3 que abri, a diferença era exatamente essa. Manter o nosso total e não mostrar o desta API.
- **Ano sem mandato volta zerado, não vazio.** É preciso cruzar com o período de exercício antes de mostrar "R$ 0,00".
- **Equipe:** varia entre os anos, mas a API não diz a que data a quantidade se refere.
- Em 2019 e 2022, numa amostra de 20 senadores, 17 responderam e 3 deram 404. Os 13 com CEAPS no ano bateram com o nosso total.

## 2. Escritórios de apoio

`/senadores/escritorios-apoio`: lista única, 27 KB.

- 81 linhas e 75 nomes distintos (há quem tenha mais de um escritório).
- Traz endereço e telefone. `partido` vem nulo.
- **Não traz código do senador:** o cruzamento é por nome. Um nome não casou ("NELSINHO TRAD FILHO").
- Não tem ano: é a situação de hoje.

## 3. Auxílio-moradia e imóvel funcional

`/senadores/auxilio-moradia-imoveis-funcionais`: 84 linhas, sem ano e sem código.

- Hoje: 63 com imóvel funcional e 1 com auxílio-moradia.
- 1 linha vem sem nome, e 2 nomes não casaram com a lista.
- **Dispensável:** o bloco `beneficios` do item 1 traz o mesmo, por ano e por código.

## 4. Remunerações

`/servidores/remuneracoes/{ano}/{mes}`: a folha inteira do mês, de 4,6 a 10,6 MB.

- **Não há código de senador,** e o `sequencial` não é chave entre a folha e o cadastro de servidores (7 sequenciais em comum, nenhum com o mesmo nome). O cruzamento só é possível pelo nome completo.
- Em novembro de 2026, 78 dos 81 senadores aparecem pelo nome.
- **O salário básico é o mesmo para os 78: R$ 46.366,19.** Variam descontos, auxílios e indenizações.
- A mesma folha traz milhares de servidores com nome e remuneração.

Recomendação: não publicar remuneração por senador. O ganho é baixo, o cruzamento por nome é frágil e a folha envolve dados de terceiros. Se quiser o dado, basta informar o subsídio como valor único, com a fonte.

## 5. Proposta

| Ordem | Item | Conteúdo | Prazo |
|---|---|---|---|
| 5a | Snapshot dos recursos utilizados | Gerar `recursos-{ano}.json`, 2019 a 2026, no workflow existente. Preservar quem a API deixar de responder. | **Antes de 01/02/2027** |
| 5b | Perfil | Gastos fora da cota, benefícios e tamanho da equipe, por ano. | Depois |
| 5c | Escritórios no perfil | Endereço e telefone, consultados ao vivo. | Depois |
| Fora | Remuneração individual e lista de auxílio-moradia | Pelos motivos acima. | |

O ponto que exige cuidado no 5a: o snapshot **nunca pode apagar** um senador já gravado só porque a API passou a responder 404. É o contrário da regra das notas, em que retiramos quem saiu do ano.

Volume: cerca de 90 chamadas por ano, perto de 750 na carga inicial.

## 6. Decisões (aprovadas em 02/01/2027)

1. Gravar o snapshot antes de 1º de fevereiro.
2. Gastos fora da cota em bloco separado da CEAPS, para o ranking não mudar de significado.
3. Remuneração individual fora.
