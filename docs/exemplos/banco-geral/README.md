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

## Passo a passo no Codespace (do banco ao `/simulado`)

Rode na raiz do repositório. Nenhum comando abaixo imprime a string de conexão.

1. **Conferir que o `DATABASE_URL` do Codespace aponta para o seu banco do Neon** (e que o Codespace alcança o banco):

   ```bash
   node -e 'const u=new URL(process.env.DATABASE_URL);console.log("host Neon:",u.hostname.endsWith("neon.tech"),"| banco:",u.pathname.slice(1),"| sslmode:",u.searchParams.get("sslmode"))'
   node -e 'const {Client}=require("pg");const c=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:15000});c.connect().then(()=>c.query("select 1 as ok")).then(r=>{console.log("conexão OK",r.rows[0]);return c.end()}).catch(e=>{console.log("FALHOU:",e.code||e.message);process.exit(1)})'
   ```

   Se o primeiro mostrar `host Neon: false` ou o segundo `FALHOU`, pare: o Codespace não está falando com o banco certo. (O aviso de `sslmode` do `pg` é só informativo.)

2. **Aplicar a migration nova nele** (cria `question_bank_questions` e `question_bank_alternatives`; não mexe nas tabelas existentes):

   ```bash
   npx prisma migrate status     # deve listar 20261201120000_create_question_bank como pendente
   npx prisma migrate deploy
   npx prisma migrate status     # deve dizer que o banco está em dia
   ```

3. **Carregar o exemplo fictício**, primeiro em dry-run e depois com `--apply` (o guia do exemplo vem de `GUIDES_DIR`):

   ```bash
   npx nx build api
   export GUIDES_DIR="$PWD/docs/exemplos/banco-geral/guias"
   node dist/apps/api/load-bank.js docs/exemplos/banco-geral/questoes-exemplo.json           # dry-run: "Aceitas: 16 (novas: 16 ...)", nada é gravado
   node dist/apps/api/load-bank.js docs/exemplos/banco-geral/questoes-exemplo.json --apply   # grava as 16
   node dist/apps/api/load-bank.js docs/exemplos/banco-geral/questoes-exemplo.json           # de novo: "sem mudança: 16"
   ```

4. **Ver o `/simulado` funcionando** (dois terminais; a API precisa do mesmo `GUIDES_DIR`):

   ```bash
   # terminal 1
   GUIDES_DIR="$PWD/docs/exemplos/banco-geral/guias" DEMO_STUDENT_ID=aluno-demo PORT=3333 npx nx serve api
   # terminal 2
   npx nx dev web
   ```

   Abra a porta 3000 e entre em `/simulado`: escolha "Certificação Fictícia (FIC-01)", o tamanho (5 ou 10) e o modo. Refaça o simulado: as questões que você ainda não viu vêm primeiro.
   Antes do `--apply` o banco está vazio, e iniciar mostra a recusa listando os três domínios que faltam.

Para tirar o exemplo do seu banco depois: `echo "DELETE FROM question_bank_questions WHERE \"certificationCode\" = 'FIC-01';" | npx prisma db execute --stdin` (as alternativas saem junto, por cascade).
