# ADR-011: Regras de produto como fonte oficial

**Date:** 2026-11-30  
**Status:** Accepted  
**Decision Maker:** Responsável do projeto (aprovação pelo merge deste ADR)  
**Affected By:** `docs/REGRAS_DO_PRODUTO.md`, ADR-004, ADR-007, ADR-008, ADR-010, CLAUDE.md (seção 1.1, seção 2 regra 6, seções 3 e 4), README.md, AGENT.md  

---

## Title

`docs/REGRAS_DO_PRODUTO.md` passa a ser a fonte oficial das regras de produto, e os ADR-004, ADR-007, ADR-008 e ADR-010 ficam parcialmente substituídos.

---

## Status

**Accepted** com o merge deste ADR. Substitui parcialmente os ADR-004, ADR-007, ADR-008 e ADR-010, que recebem um aviso no topo com o texto original preservado. Este ADR é só documentação: nenhum código, dependência, variável de ambiente ou migration é criado por ele.

---

## Context

O projeto foi conduzido em várias sessões, e os resumos de cada uma divergiam sobre pontos centrais: como os simulados são gerados, se respeitam as regras de cada prova, e em que ordem o produto é construído. A visão original da autora (importar questões por arquivo e gerar simulados de 25 ou 65 questões respeitando os pesos dos domínios de cada prova, nos modos estudo e prova) ficou registrada só no ADR-008, como backlog da Etapa 4. A geração por IA (ADR-010) foi construída sem conhecer certificação, domínio ou peso.

Para eliminar a divergência, a autora escreveu `docs/REGRAS_DO_PRODUTO.md`, independente de etapa, com precedência sobre qualquer outro documento em questões de produto. Este ADR registra o que isso muda nas decisões anteriores.

---

## Decision

### 1. Precedência

1. `docs/REGRAS_DO_PRODUTO.md` é a fonte oficial das regras de produto.
2. Regras de código continuam no CLAUDE.md.
3. Em conflito de produto, vale o REGRAS. O ADR afetado é atualizado ou recebe aviso de substituição.
4. Só a autora altera o REGRAS. Nenhuma sessão de IA o altera por conta própria.

### 2. ADR-004 (entrada por arquivo): parcialmente substituído

**Continua valendo:** modelo estruturado em JSON e Markdown, modelo para download, validação com Zod em `shared/contracts`, erros claros por questão, port `QuestionImporter`, PDF e DOCX fora do escopo atual.

**Muda:**
- A validação é feita **contra o perfil da prova**, não contra tipos fixos. A frase "tipos de questão fixos 4/1 e 5/2" deixa de valer.
- O modelo de importação inclui **certificação e domínio** de cada questão (resolve a pergunta 9 do ADR-008).
- A **explicação é obrigatória** em toda questão.
- Questões inválidas não impedem a importação das válidas: voltam numa **lista de rejeitadas**, com o motivo.
- O arquivo serve a dois usos: o **admin** alimenta o banco geral, e o **mentor** cria um simulado fixo na sua organização, que não pode passar do total de questões da prova real.

### 3. ADR-007 (organização pessoal, visibilidade e moderação): parcialmente substituído

**Continua valendo:** item 3, o **admin da plataforma** como atributo `platformRole` do `User`, distinto de `MENTOR` e fora de `Membership`.

**Adiado, fora das regras vigentes:** organização pessoal automática, visibilidade `PRIVATE`/`UNLISTED`/`PUBLIC`, moderação, contestação, denúncia e termos de uso para conteúdo público. Voltam a valer só por nova decisão da autora, em ADR próprio.

**Resolvido:** retenção de tentativas e resultados (pergunta 9). As tentativas são guardadas **por tempo indeterminado, até o aluno excluir a conta**, e a exclusão remove as tentativas do aluno.

### 4. ADR-008 (banco por certificação): parcialmente substituído

O banco por certificação **deixa de ser backlog da Etapa 4 e passa a ser o núcleo do produto**.

**Continua valendo:** os conceitos de certificação, blueprint, banco e `ExamGenerator`; o método do maior resto com aritmética inteira e desempate determinístico; a recusa quando um domínio tem menos questões que a cota; a recomendação de 2 a 3 vezes a cota; a preferência por questões ainda não vistas; o snapshot das questões na tentativa; o cadastro só pelo admin; questões originais e o aviso de não afiliação.

**Muda:**
- **Propriedade:** banco geral, guias e perfis de prova são **recursos da plataforma, sem `organizationId`**. Substitui a "organização da plataforma" do item 2.
- **Tamanhos:** vêm do perfil da prova. 25 e 65 são exemplos, não valores fixos.
- **Formato das questões:** vem do perfil da prova.
- **Alternativas:** sempre na ordem original, sem embaralhamento (fecha o item 5.3 e a pergunta 11).
- **Guias:** cada prova tem um guia em Markdown em `docs/certificacoes/`, um arquivo por prova nomeado pelo código, transcrito do guia oficial pelo admin. Um **roteador de guias** seleciona o guia pelo código da certificação. Os pesos somam exatamente 100%, e cada versão do guia oficial gera uma nova versão do perfil (resolve em parte as perguntas 2 e 3).

### 5. Tipos de simulado e de tentativa

1. **Simulado geral:** sorteado do banco geral a cada tentativa, nos tamanhos do perfil. Pertence à plataforma.
2. **Simulado do mentor:** questões fixas, sempre as mesmas, criadas por arquivo ou IA. Pertence à organização do mentor, que é responsável por mantê-lo atualizado.
3. As tentativas são **dois tipos explícitos** no domínio, nunca um `organizationId` opcional:
   - tentativa de simulado do mentor: `organizationId` obrigatório;
   - tentativa de simulado geral: pertence ao aluno, guarda a versão do perfil e não tem organização.

### 6. Modos e resultado

1. Todo simulado oferece os **modos estudo e prova** (REGRAS, seção 9).
2. Questão com mais de uma correta só conta se o aluno marcar todas as corretas e nenhuma errada. Não há nota parcial.
3. No modo estudo, a resposta trava depois do feedback. Tentativa finalizada não pode ser alterada.

### 7. ADR-010 (IA): parcialmente substituído

**Continua valendo:** port `QuestionDraftGenerator`, `mock` como padrão, CI sem chamada real, chave só no servidor, ação de gerar só para `MENTOR` e só com provedor configurado, saída validada com Zod, nada publica sozinho, regras de devolução de cota (item 7), rodadas de correção (item 10) e os achados 14 a 18.

**Muda:**
- A geração é **por domínio**: o mentor escolhe a certificação e um, vários ou todos os domínios. Não escolhe quantidade. O texto colado passa a ser opcional.
- A IA recebe o **guia da prova**, selecionado pelo roteador de guias.
- A **quantidade** é a que couber no orçamento, sem passar do total de questões da prova real. A **distribuição** é proporcional aos pesos dos domínios escolhidos, recalculados entre eles.
- Toda questão gerada traz **explicação curta**, de 1 a 2 frases.
- O limite por mentor passa a ser um **orçamento de 8.000 tokens de saída por dia**. Substitui o limite de 10 gerações por dia e o máximo de 10 por pedido.
- O **teto global diário continua existindo**, agora medido em tokens, abaixo da cota real dos provedores.
- Um **roteador de modelos** escolhe entre os provedores configurados (ex.: Groq, Google). Substitui a seleção de um único provedor por `AI_PROVIDER`.

### 8. CLAUDE.md

1. Seção 2, regra 6: todo recurso de organização carrega `organizationId`. `User`, guias, perfis de prova, banco geral e tentativas de simulado geral não pertencem a uma organização.
2. Linha sobre tipos fixos: o formato das questões vem do perfil da prova. Os tipos atuais (4/1 e 5/2) permanecem no código apenas até a migração para o perfil.
3. Seção 4: a IA continua atrás do port, e a escolha do provedor passa por um roteador de modelos.

---

## Consequences

### Positivos ✅

1. Uma única fonte de verdade para o produto, independente de etapa e de sessão.
2. A visão original volta ao centro: simulados que respeitam as regras de cada prova.
3. Importação e IA passam a alimentar o mesmo modelo de questão, validado contra o mesmo perfil.
4. O admin da plataforma fica definido sem depender da organização pessoal.

### Negativos ❌ e riscos

1. **O código atual contradiz várias regras** (tipos fixos, IA por texto e quantidade, limite em gerações, ausência de explicação, de perfil e do contexto `quiz`). A lista está na análise de lacunas do PR que introduz este ADR. Nada é corrigido aqui.
2. **O orçamento por mentor conta só tokens de saída**, mas a cota dos provedores conta entrada e saída, e o tool calling reenvia a conversa a cada rodada (ADR-010, itens 9 e 17, e Consequências, item 2). Sem medir o total por geração, o teto global em tokens não é confiável.
3. **Exclusão de conta:** as chaves estrangeiras usam `onDelete: Restrict` (ADR-009). O use case de exclusão precisa remover tentativas e vínculos explicitamente.
4. **Trabalho editorial:** o banco geral e os guias dependem do admin transcrever guias oficiais e cadastrar muitas questões originais, e de reconferir os guias a cada versão da prova.
5. Sem organização pessoal, simulados individuais fora de uma organização não existem por enquanto.

---

## Alternatives Considered

### ❌ Alternativa 1: emendar cada ADR antigo separadamente

**Problemas:** a mudança ficaria espalhada em quatro documentos, sem um registro único do motivo.  
**Por que rejected:** dificulta entender a mudança como um todo.

### ❌ Alternativa 2: reescrever os ADRs antigos

**Problemas:** apaga o histórico das decisões.  
**Por que rejected:** ADR é registro histórico.

### ✅ Alternativa 3: novo ADR e aviso no topo dos ADRs afetados, texto original preservado (ESCOLHIDA)

**Por que aceita:** registra a mudança num lugar só e preserva o histórico.

---

## Related ADRs

- **ADR-004:** importação por modelo estruturado (parcialmente substituído)
- **ADR-005:** convite por link com token (sem alteração)
- **ADR-007:** organização pessoal, visibilidade e moderação (parcialmente substituído)
- **ADR-008:** banco de questões por certificação (parcialmente substituído)
- **ADR-009:** persistência do `identity` (relevante para a exclusão de conta)
- **ADR-010:** IA gratuita e opcional (parcialmente substituído)

---

## References

- `docs/REGRAS_DO_PRODUTO.md`
- CLAUDE.md, seções 1.1, 2, 3 e 4
- `docs/certificacoes/README.md`
