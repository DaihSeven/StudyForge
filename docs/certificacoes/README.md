# Guias de certificação

Cada prova de certificação suportada pelo StudyForge tem **um arquivo** nesta pasta,
nomeado pelo código da prova em minúsculas, com o provedor na frente (ex.:
`aws-clf-c02.md`). A fonte das regras é [`../REGRAS_DO_PRODUTO.md`](../REGRAS_DO_PRODUTO.md),
seção 5. Este README só explica o formato e não repete as regras.

## Como usar

1. Copie `_modelo.md` para `<provedor>-<codigo>.md`.
2. Transcreva os valores **do guia oficial da prova**, sem completar nada de memória.
   Nem a IA nem o código inventam pesos, tempos, formatos ou notas de corte.
3. Confira que a soma dos pesos dos domínios dá exatamente 100%. Caso contrário o
   perfil é recusado.
4. Quando o guia oficial mudar de versão, crie uma nova versão do perfil (campo
   "Versão do guia"). Tentativas antigas continuam ligadas à versão em que foram feitas.

Só o admin da plataforma cadastra guias e perfis. Nenhuma sessão de IA preenche estes
arquivos por conta própria.

## Formato

Cada arquivo tem duas partes:

- **Perfil da prova:** os campos da seção 5 de `REGRAS_DO_PRODUTO.md` (certificação,
  versão do guia, total de questões, tamanhos do simulado geral, domínios com peso,
  tipos de questão, tempo e nota de corte). É a parte que o sistema lê.
- **Descrição do conteúdo de cada domínio:** texto livre transcrito do guia, que o
  roteador entrega à validação, ao sorteio e à geração por IA.

O arquivo `_modelo.md` é o ponto de partida e **não é uma prova**: nenhum valor dele
vale para nenhuma certificação.
