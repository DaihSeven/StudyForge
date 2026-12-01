# Guias de certificação

Cada prova de certificação suportada pelo StudyForge tem **um arquivo** nesta pasta,
nomeado pelo código da prova em minúsculas, com o provedor na frente (ex.:
`aws-clf-c02.md`). A fonte das regras é [`../REGRAS_DO_PRODUTO.md`](../REGRAS_DO_PRODUTO.md),
seção 5. Este README só explica o formato e não repete as regras.

## Como usar

1. Copie `_modelo.md` para `<provedor>-<codigo>.md`, em minúsculas (ex.: `aws-clf-c02.md`). O nome precisa bater com o **Provedor** e o
   **Código da prova** escritos dentro do arquivo (provedor `AWS` e código `CLF-C02` => `aws-clf-c02.md`).
2. Transcreva os valores **do guia oficial da prova**, sem completar nada de memória. Nem a IA nem o código inventam pesos, tempos, formatos ou notas de corte.
3. Preencha a coluna **Origem** em TODAS as linhas: `guia oficial` ou `decisão da autora: <motivo>`. É assim que o arquivo registra o que veio do guia e o que foi decidido.
4. Confira que a soma dos pesos dos domínios dá exatamente 100%. Caso contrário o perfil é recusado.
5. Valide localmente (abaixo) antes de abrir o PR.
6. Quando o guia oficial mudar de versão, atualize o arquivo e o campo "Versão do guia". Só a versão atual fica no arquivo; tentativas antigas guardam o perfil
   da versão em que foram feitas.

Só o admin da plataforma cadastra guias e perfis. Nenhuma sessão de IA preenche estes arquivos por conta própria.

## Formato

Cada arquivo tem duas partes, em Markdown, com os títulos e os nomes de campo **exatos** do `_modelo.md` (são o que o sistema lê):

- **Perfil da prova:** tabela de campos (provedor, nome, código, versão do guia, total de questões, tamanhos do simulado geral, tempo, nota de corte e pontuação
  oficial de aprovação), tabela de tipos de questão e tabela de domínios com peso.
- **Descrição do conteúdo de cada domínio:** um bloco `### <Código>: <Nome>` por domínio, com o texto transcrito do guia, que o roteador entrega à validação,
  ao sorteio e à geração por IA.

Texto solto e títulos desconhecidos fora das tabelas são ignorados. `_modelo.md` e este README não são guias.

O arquivo `_modelo.md` é o ponto de partida e **não é uma prova**: nenhum valor dele vale para nenhuma certificação.

## Como o guia chega à API

No build, os `*.md` desta pasta são copiados para `dist/apps/api/guias/`. Na subida, a API lê, valida e carrega todos os guias. **Um guia inválido impede a API de subir**,
e a mensagem lista todos os problemas de todos os arquivos (`arquivo:linha [código] motivo`). `GET /api/certifications` lista os guias e
`GET /api/certifications/<CÓDIGO>` devolve o perfil completo.

## Como validar um guia localmente

```bash
# 1. valida TODOS os guias desta pasta (formato, pesos, tamanhos, formatos de questão, descrições, nome do arquivo)
npx nx test quiz-infra --skip-nx-cache -- real-guides

# 2. confere pela API de verdade (a API compila copiando os guias e falha ao subir se algum for inválido)
npx nx build api
DEMO_STUDENT_ID=aluno-demo PORT=3333 node dist/apps/api/main.js
curl -s http://localhost:3333/api/certifications
curl -s http://localhost:3333/api/certifications/CLF-C02
```

## Banco geral de questões

O simulado geral sorteia as questões do **banco geral** (`docs/REGRAS_DO_PRODUTO.md`, seção 8), que só o admin alimenta. Enquanto não há upload pela tela (Fatia 6), a carga é feita
por um script de linha de comando, a partir de um arquivo JSON no formato do contrato `ExamQuestion` (`libs/shared/contracts/src/lib/exam-question.schema.ts`):

```bash
npx nx build api
node dist/apps/api/load-bank.js dados-privados/minhas-questoes.json           # DRY-RUN (padrão): valida e relata, NADA é gravado
node dist/apps/api/load-bank.js dados-privados/minhas-questoes.json --apply   # grava as questões aceitas
```

- **O admin revisa o arquivo antes de usar `--apply`.** Toda questão nasce como rascunho e só entra no banco depois de revisão humana (REGRAS 6 e 12.1): o `--apply` é a
  aprovação do admin, e o arquivo é o que ele revisou. O dry-run mostra o relatório (novas, atualizadas, sem mudança e rejeitadas, com o motivo de cada uma) para a revisão.
- Cada questão é validada contra o guia **da sua certificação** (o `certificationCode` da questão escolhe o guia): o domínio precisa existir, o formato (alternativas e corretas) precisa
  ser um dos tipos do perfil, as letras ficam em ordem e a explicação é obrigatória. Questão inválida não impede as válidas e volta na lista de rejeitadas.
- A questão guarda a **versão do guia** contra a qual foi validada. O sorteio só usa as questões da versão atual do perfil: quando o guia mudar de versão, recarregue (ou revise) as questões.
- Recarregar o mesmo `id` atualiza a questão (é assim que o admin edita). Códigos de saída: `0` tudo aceito, `1` houve rejeitadas, `2` erro de uso ou de arquivo.
- A API e o script leem os guias de `dist/apps/api/guias/` (ou de `GUIDES_DIR`) e usam o `DATABASE_URL` do ambiente.

### Questões reais nunca entram no repositório

**O repositório é público.** Questões reais do banco geral **nunca** são commitadas: ficam na pasta `dados-privados/`, que está no `.gitignore`. Guarde ali os arquivos de carga reais e rode o
script apontando para eles. Só questões **fictícias** (como as de `docs/exemplos/banco-geral/`) podem ir para o repositório, e as questões devem ser originais: nada de dumps nem
cópia de provas reais (REGRAS 6).

Para experimentar sem nenhum dado real, veja `docs/exemplos/banco-geral/README.md`.
