# <Provedor> <Nome da certificação> (<CÓDIGO>)

> Modelo vazio. Preencher só com valores transcritos do guia oficial da prova.
> Regras do perfil: `docs/REGRAS_DO_PRODUTO.md`, seção 5. Todo valor que NÃO vem literalmente do guia oficial
> precisa dizer isso na coluna **Origem**. Nada é completado de memória. Os títulos e os nomes dos campos abaixo
> são lidos pelo sistema: não renomeie.
>
> Nome do arquivo: `<provedor>-<codigo>.md` em minúsculas, igual ao Provedor e ao Código da prova escritos aqui
> (ex.: provedor `AWS` e código `CLF-C02` => `aws-clf-c02.md`).
>
> **Origem** (obrigatória em toda linha): `guia oficial` ou `decisão da autora: <motivo>`.

## Perfil da prova

| Campo | Valor | Origem |
| --- | --- | --- |
| Provedor | | |
| Nome da certificação | | |
| Código da prova | | |
| Versão do guia | | |
| Total de questões da prova | | |
| Tamanhos do simulado geral | | |
| Tempo (minutos) | | |
| Nota de corte (%) | | |
| Pontuação oficial de aprovação | | |

Como preencher:

- **Tamanhos do simulado geral:** números separados por vírgula (ex.: `25, 65`), cada um até o total de questões da prova.
- **Nota de corte (%):** percentual de acertos de 1 a 100. Quando o guia usa pontuação escalonada, a conversão para percentual é decisão da autora:
  registre na Origem o valor oficial em pontos e que a conversão é decisão sua.
- **Pontuação oficial de aprovação:** texto livre, como o guia diz (ex.: `700 de 1.000`). Aparece ao lado da nota de corte, com o nome do provedor.

### Tipos de questão

Uma linha por formato aceito, pelo menos uma.

| Nº de alternativas | Nº de corretas | Origem |
| --- | --- | --- |
| | | |

### Domínios e pesos

A soma dos pesos precisa dar exatamente 100%. O Código é o identificador estável do domínio (curto, sem espaço, ex.: `D1`).
A ordem da tabela é a ordem do perfil.

| Código | Nome | Peso (%) | Origem |
| --- | --- | --- | --- |
| | | | |

## Descrição do conteúdo de cada domínio

Um bloco por domínio da tabela, com o mesmo Código e o mesmo Nome.

### <Código do domínio>: <Nome do domínio>

<Transcrever do guia oficial.>
