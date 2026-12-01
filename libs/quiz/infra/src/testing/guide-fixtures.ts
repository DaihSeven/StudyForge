/** Guias FICTÍCIOS para os testes (certificação "Exemplo", código FIC-01). Nenhum dado de prova real. Não entra no build da lib. */

export const VALID_GUIDE = `# Exemplo Certificação Fictícia (FIC-01)

> Guia fictício de teste.

## Perfil da prova

| Campo | Valor | Origem |
| --- | --- | --- |
| Provedor | Exemplo | guia oficial |
| Nome da certificação | Certificação Fictícia | guia oficial |
| Código da prova | FIC-01 | guia oficial |
| Versão do guia | ficticia-1 | guia oficial |
| Total de questões da prova | 65 | guia oficial |
| Tamanhos do simulado geral | 25, 65 | decisão da autora: tamanhos oferecidos no produto |
| Tempo (minutos) | 90 | guia oficial |
| Nota de corte (%) | 70 | decisão da autora: conversão de 700 de 1.000 pontos para percentual |
| Pontuação oficial de aprovação | 700 de 1.000 | guia oficial |

### Tipos de questão

| Nº de alternativas | Nº de corretas | Origem |
| --- | --- | --- |
| 4 | 1 | guia oficial |
| 5 | 2 | decisão da autora: o guia não dá o número exato de corretas |

### Domínios e pesos

A soma dos pesos precisa dar exatamente 100%.

| Código | Nome | Peso (%) | Origem |
| --- | --- | --- | --- |
| D1 | Conceitos fictícios | 40 | guia oficial |
| D2 | Segurança fictícia | 30 | guia oficial |
| D3 | Tecnologia fictícia | 20 | guia oficial |
| D4 | Custos fictícios | 10 | guia oficial |

## Descrição do conteúdo de cada domínio

### D1: Conceitos fictícios

Descrição fictícia do primeiro domínio.
Segunda linha da descrição.

### D2: Segurança fictícia

Descrição fictícia do segundo domínio.

### D3: Tecnologia fictícia

Descrição fictícia do terceiro domínio.

### D4: Custos fictícios

Descrição fictícia do quarto domínio.
`;

/** Troca UMA ocorrência de `from` por `to` e falha se `from` não existir (o teste não pode passar por engano). */
export function edit(text: string, from: string, to: string): string {
  if (!text.includes(from)) {
    throw new Error(`fixture: texto não encontrado: ${from}`);
  }
  return text.replace(from, to);
}

/** Um guia fictício válido, com outro código e provedor (para testar vários guias). */
export function guideWith(provider: string, code: string): string {
  return edit(edit(edit(VALID_GUIDE, '| Provedor | Exemplo |', `| Provedor | ${provider} |`), '| Código da prova | FIC-01 |', `| Código da prova | ${code} |`), '# Exemplo Certificação Fictícia (FIC-01)', `# ${provider} Certificação Fictícia (${code})`);
}
