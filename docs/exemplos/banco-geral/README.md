# Exemplo fictício do banco geral

Tudo aqui é **inventado** (certificação `FIC-01`, reino da Exemplândia) e serve só para experimentar o banco geral e o sorteio. Nenhum valor vale para uma prova real.

- `guias/exemplo-fic-01.md`: guia fictício (tamanhos 5 e 10; domínios D1 40%, D2 35% e D3 25%).
- `questoes-exemplo.json`: 16 questões fictícias (D1: 6, D2: 6, D3: 4) no formato do contrato `ExamQuestion`.

O guia fica **fora** de `docs/certificacoes/` de propósito: aquela pasta é a das provas de verdade e vai para o build. Para usar este exemplo, aponte `GUIDES_DIR` para a pasta `guias/` daqui
(a API e o script de carga leem `GUIDES_DIR` no lugar dos guias do build).

```bash
export GUIDES_DIR="$PWD/docs/exemplos/banco-geral/guias"
node dist/apps/api/load-bank.js docs/exemplos/banco-geral/questoes-exemplo.json           # dry-run
node dist/apps/api/load-bank.js docs/exemplos/banco-geral/questoes-exemplo.json --apply   # grava
```

Os testes (`example-files.spec.ts`, em `quiz-infra`) garantem que estes arquivos continuam válidos.
