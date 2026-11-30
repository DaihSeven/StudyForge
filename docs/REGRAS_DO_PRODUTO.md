# StudyForge — Regras do Produto

> Fonte oficial das regras de produto do StudyForge. Vale para qualquer etapa, marco ou sessão. Em conflito com qualquer outro documento, **vale este**.

## 1. Precedência e alcance

- Este documento define **o que o produto faz e quais regras ele respeita**. Não descreve ordem de desenvolvimento nem estado do projeto.
- Regras de código (camadas, fronteiras, lint, TDD, CI) ficam no `CLAUDE.md`.
- ADRs e specs continuam válidos naquilo que não contradizem este documento. Em conflito, o ADR é atualizado ou marcado como substituído.
- Resumos de sessões antigas ("Etapa1_1" e "Parte 2") eram especulações e **não são fonte**.
- Só a autora altera estas regras. Toda mudança é registrada aqui e em ADR. Nenhuma sessão de IA altera este documento por conta própria.

## 2. Visão

O StudyForge transforma questões em **simulados interativos que respeitam as regras de cada prova de certificação**: número de questões, domínios e seus pesos, e formato das questões.

AWS é o primeiro provedor, começando pelo AWS Certified Cloud Practitioner (CLF-C02). Depois vêm as demais provas da AWS e outros provedores, como Magalu Cloud, Google Cloud e Azure. O domínio do sistema é genérico: nenhuma regra de código conhece "AWS" como conceito.

## 3. Papéis

| Papel | Pode | Não pode |
| --- | --- | --- |
| **Admin da plataforma** | Cadastrar guias e perfis de prova. Cadastrar, revisar e aprovar questões do banco geral. | — |
| **Mentor** | Criar simulados fixos na sua organização, por arquivo ou por IA. Revisar, editar e excluir os próprios simulados. | Alterar o banco geral, guias ou perfis de prova. |
| **Aluno** | Fazer simulados gerais e os simulados das organizações de que participa. Ver seus resultados. Excluir a própria conta. | Ver rascunhos ou questões não aprovadas. |

## 4. Tipos de simulado

O produto tem dois tipos de simulado, com regras diferentes.

| | **Simulado geral** | **Simulado do mentor** |
| --- | --- | --- |
| Origem das questões | Banco geral, mantido pelo admin | Arquivo importado ou geração por IA do mentor |
| Onde vive | Plataforma | Organização do mentor |
| Questões | **Sorteadas a cada tentativa** | **Fixas**: sempre as mesmas |
| Tamanho | Tamanhos oferecidos no perfil da prova (ex.: 25 e 65) | Até o número total de questões da prova real |
| Distribuição por domínio | Cota por peso do perfil (seção 8) | Por peso, quando gerado por IA (seção 7.2) |
| Refazer | Ilimitado, com novo sorteio | Ilimitado, com as mesmas questões |
| Atualização | Admin mantém o banco | Mentor é responsável por editar ou excluir questões defasadas |
| Modos | Estudo e prova | Estudo e prova |

## 5. Guia e perfil de prova

Cada certificação tem um **guia** em Markdown, transcrito pelo admin a partir do guia oficial da prova.

- Os guias ficam em `docs/certificacoes/`, **um arquivo por prova**, nomeado pelo código (ex.: `aws-clf-c02.md`).
- Cada guia contém o **perfil da prova** (campos abaixo) e a **descrição do conteúdo de cada domínio**.
- Um **roteador** seleciona o guia exato pelo código da certificação. Validação, sorteio e geração por IA usam sempre o guia selecionado por ele.

**Campos do perfil**

| Campo | O que define |
| --- | --- |
| Certificação | Provedor, nome e código da prova |
| Versão do guia | Versão do guia oficial transcrito |
| Total de questões da prova | Número de questões da prova real |
| Tamanhos do simulado geral | Quantidades oferecidas ao aluno (ex.: 25 e 65) |
| Domínios | Nome e descrição do conteúdo de cada domínio |
| Peso por domínio | Percentual de cada domínio, somando 100% |
| Tipos de questão | Para cada tipo: número de alternativas e número de corretas |
| Tempo | Duração da prova real |
| Nota de corte | Percentual para "aprovado" |

**Regras do perfil**

- Todos os valores vêm **do guia oficial** da prova. Nem a IA nem o código inventam pesos, tempos, formatos ou notas de corte.
- A soma dos pesos precisa dar exatamente 100%. Caso contrário, o perfil é recusado.
- O formato das questões é **configuração do perfil**, não regra fixa do domínio. O formato "4 alternativas com 1 correta" e "5 alternativas com 2 corretas" é apenas um valor possível de perfil.
- Quando o guia oficial muda de versão, cria-se uma nova versão do perfil. Tentativas antigas continuam ligadas à versão em que foram feitas.

## 6. Questão

- Toda questão tem: certificação, domínio, tipo, enunciado, alternativas, alternativas corretas e **explicação**.
- O formato da questão precisa corresponder a um dos tipos definidos no perfil da prova.
- A explicação é **obrigatória**. Questão sem explicação não é aprovada.
- As alternativas são exibidas **na ordem original**, sem embaralhamento.
- Toda questão nasce como **rascunho** e só fica disponível depois de revisão e aprovação humana.
- As questões são **originais**. É proibido copiar dumps ou questões de provas reais.
- A plataforma informa que o StudyForge não é afiliado à AWS nem a outras certificadoras.

## 7. Entradas de questões

As duas entradas produzem rascunhos e passam pela **mesma validação contra o perfil da prova**. O núcleo do simulado não sabe de qual entrada a questão veio.

### 7.1 Arquivo .json ou .md

- A plataforma oferece um **modelo para download** em JSON e em Markdown.
- O admin usa o arquivo para alimentar o banco geral. O mentor usa para criar um simulado fixo na sua organização.
- A validação aponta erros por questão (ex.: "questão 3: o domínio X não existe nesta prova").
- Questões inválidas não impedem a importação das válidas. Elas voltam numa lista de rejeitadas, com o motivo.
- Um simulado do mentor não pode passar do número total de questões da prova real.

### 7.2 Geração por IA por domínio

- O mentor escolhe a certificação e **um, vários ou todos os domínios**. Não escolhe quantidade e não precisa colar texto.
- Antes de gerar, a IA recebe o **guia da prova**, selecionado pelo roteador: perfil e descrição dos domínios escolhidos.
- **Quantidade:** a IA gera quantas questões couberem no orçamento diário, **sem passar do número total de questões da prova real**.
- **Distribuição:** proporcional aos pesos dos domínios escolhidos, recalculados entre eles. Com um único domínio, todas as questões são dele.
- **Explicação curta:** questões geradas por IA trazem explicação breve (1 a 2 frases) justificando a alternativa correta, para economizar tokens.
- **Orçamento:** cada mentor tem **8.000 tokens de saída por dia**. Na prática, isso permite cerca de um simulado por dia, com quantidade que varia conforme o nível da prova.
- Cada questão gerada passa pela tool de validação contra o perfil. Itens inválidos são descartados e informados ao mentor.
- Colar um texto de apoio é **opcional**, para direcionar as questões a um material específico.
- A tela avisa para não colar dados pessoais de estudantes, pois o texto vai a um provedor externo (LGPD).

**Referência de volume com 8.000 tokens de saída** (estimativa, em português)

| Nível da prova | Estrutura típica | Tokens por questão | Questões estimadas |
| --- | --- | --- | --- |
| Foundational | Enunciado curto, alternativas, explicação breve | 150 a 200 | 40 a 53 |
| Associate | Cenário de um parágrafo, alternativas, explicação breve | 300 a 450 | 17 a 26 |
| Professional / Specialty | Estudo de caso longo, alternativas longas, justificativa | 500 a 700 | 11 a 16 |

**Provedores de IA**

- A IA é **opcional e gratuita**, sempre atrás de um port.
- Um **roteador de modelos** escolhe entre os provedores configurados (ex.: Groq, Google), para ampliar a capacidade de geração e atender mais mentores.
- `mock` é o provedor padrão. O CI nunca chama um provedor real.

## 8. Banco geral e sorteio

**Banco geral**

- Só o admin cadastra questões no banco geral, que pode ter milhares de questões por certificação.
- Toda questão do banco pertence a uma certificação e a um domínio, e só entra depois de aprovada.
- O mínimo recomendado por domínio é de 2 a 3 vezes a cota do maior simulado, para que os sorteios variem.

**Sorteio**

- A cota de cada domínio é o tamanho do simulado vezes o peso do domínio.
- Frações são resolvidas pelo **maior resto**, com desempate fixo (ex.: 65 × 24% = 15,6).
- Se um domínio tem menos questões que a cota, o sistema **recusa** montar o simulado e informa qual domínio falta. Nunca completa com outro domínio.
- O sorteio prefere questões que o aluno ainda não viu.
- A tentativa guarda um **snapshot** das questões sorteadas, para que edições futuras não alterem resultados antigos.

## 9. Modos estudo e prova

O aluno escolhe o modo ao iniciar qualquer simulado. O modo não altera as questões, só o momento do feedback.

| | **Modo estudo** | **Modo prova** |
| --- | --- | --- |
| Feedback | Logo após cada resposta: certo ou errado, alternativa correta e explicação | Só ao finalizar |
| Tempo | Sem limite | Baseado no tempo do perfil, com envio automático ao esgotar |
| Mudar resposta | Não: a resposta trava após o feedback | Sim, até finalizar |
| Resultado | Acertos e percentual, total e por domínio | Acertos e percentual, total e por domínio, aprovado ou não pela nota de corte, e todas as explicações |

## 10. Resultado e dados do aluno

- Questão com mais de uma correta só conta como certa se o aluno marcar **todas** as corretas e nenhuma errada. **Não há nota parcial.**
- O resultado por domínio mostra onde o aluno precisa estudar mais.
- Depois de finalizada, a tentativa não pode ser alterada.
- As tentativas são guardadas **por tempo indeterminado, até o aluno excluir a conta**. A exclusão da conta remove as tentativas do aluno.

## 11. Organização e acesso

- O `User` é identidade global e não pertence a uma organização.
- Simulados do mentor e suas tentativas carregam `organizationId` obrigatório.
- Tentativas do simulado geral pertencem ao aluno e não carregam organização.
- Guias, perfis de prova e banco geral são **recursos da plataforma** e não pertencem a uma organização.
- O aluno acessa os simulados do mentor apenas nas organizações de que participa. A entrada em organizações segue o ADR-005 (convite por link).

## 12. Regras invariantes

1. **Nada publica sozinho.** Nem IA, nem importação, nem automação. Toda questão passa por revisão humana.
2. **O simulado respeita o perfil da prova.** Números, pesos e formatos vêm do guia, nunca de valores fixos no código.
3. **Valores vêm do guia oficial.** Ninguém, nem a IA, inventa pesos, tempos, formatos ou notas de corte.
4. **Toda questão tem explicação.**
5. **Todo simulado oferece os modos estudo e prova.**
6. **Simulado geral é sorteado; simulado do mentor é fixo.**
7. **Só o admin altera o banco geral, os guias e os perfis.**
8. **As entradas são independentes do simulado.**
9. **IA é opcional e gratuita**, atrás de um port e de um roteador de modelos, com `mock` como padrão.
10. **Questões originais.** Nada de dumps ou cópia de provas reais.
11. **Segredos fora do repositório.** Chaves e strings de conexão só em Codespaces Secrets.
