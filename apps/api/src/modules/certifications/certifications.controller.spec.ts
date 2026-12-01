import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { CertificationSummarySchema, ExamProfileSchema } from '@studyforge/shared/contracts';
import { GUIDES_DIR_TOKEN } from '@studyforge/quiz/infra';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CertificationsModule } from './certifications.module';

/** Guia FICTÍCIO (certificação "Exemplo"). Nenhum dado de prova real. */
const guide = (provider: string, code: string, extra = '') => `# ${provider} Certificação Fictícia (${code})

## Perfil da prova

| Campo | Valor | Origem |
| --- | --- | --- |
| Provedor | ${provider} | guia oficial |
| Nome da certificação | Certificação ${code} | guia oficial |
| Código da prova | ${code} | guia oficial |
| Versão do guia | ficticia-1 | guia oficial |
| Total de questões da prova | 65 | guia oficial |
| Tamanhos do simulado geral | 25, 65 | decisão da autora: tamanhos oferecidos no produto |
| Tempo (minutos) | 90 | guia oficial |
| Nota de corte (%) | 70 | decisão da autora: conversão de 700 de 1.000 pontos |
| Pontuação oficial de aprovação | 700 de 1.000 | guia oficial |

### Tipos de questão

| Nº de alternativas | Nº de corretas | Origem |
| --- | --- | --- |
| 4 | 1 | guia oficial |
| 5 | 2 | decisão da autora: o guia não dá o número exato |

### Domínios e pesos

| Código | Nome | Peso (%) | Origem |
| --- | --- | --- | --- |
| D1 | Primeiro | ${extra || '60'} | guia oficial |
| D2 | Segundo | 40 | guia oficial |

## Descrição do conteúdo de cada domínio

### D1: Primeiro

Texto fictício do primeiro domínio de ${code}.

### D2: Segundo

Texto fictício do segundo domínio de ${code}.
`;

describe('CertificationsController (HTTP, guias fictícios em pasta temporária)', () => {
  let dir: string;
  let app: INestApplication | undefined;
  beforeEach(async () => {
    dir = await mkdtemp(join(tmpdir(), 'api-guias-'));
  });
  afterEach(async () => {
    await app?.close();
    app = undefined;
    await rm(dir, { recursive: true, force: true });
  });

  async function start() {
    const moduleRef = await Test.createTestingModule({ imports: [CertificationsModule] }).overrideProvider(GUIDES_DIR_TOKEN).useValue(dir).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    await app.listen(0);
    return `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}/api/certifications`;
  }
  const get = async (url: string) => {
    const response = await fetch(url);
    return { status: response.status, body: (await response.json()) as unknown, headers: response.headers };
  };
  const writeGuides = async () => {
    await writeFile(join(dir, 'exemplo-fic-02.md'), guide('Exemplo', 'FIC-02'));
    await writeFile(join(dir, 'exemplo-fic-01.md'), guide('Exemplo', 'FIC-01'));
  };

  it('GET /api/certifications lists the loaded guides in a stable order by code, valid for the contract', async () => {
    await writeGuides();
    const base = await start();
    const { status, body } = await get(base);
    expect(status).toBe(200);
    const list = body as { code: string }[];
    expect(list.map((c) => c.code)).toEqual(['FIC-01', 'FIC-02']);
    expect(list.every((c) => CertificationSummarySchema.safeParse(c).success)).toBe(true);
    expect(list[0]).toEqual({ code: 'FIC-01', provider: 'Exemplo', name: 'Certificação FIC-01', guideVersion: 'ficticia-1' });
  });

  it('GET /api/certifications is an empty list when there are no guides yet', async () => {
    const base = await start();
    expect(await get(base)).toMatchObject({ status: 200, body: [] });
  });

  it('GET /api/certifications/:code returns the full profile of that guide, valid for ExamProfileSchema, with the domain descriptions and the official passing score', async () => {
    await writeGuides();
    const base = await start();
    const { status, body } = await get(`${base}/FIC-02`);
    expect(status).toBe(200);
    expect(ExamProfileSchema.safeParse(body).success).toBe(true);
    const profile = body as { certification: { code: string }; domains: { description: string }[]; officialPassingScore: string; passingScorePercent: number };
    expect(profile.certification.code).toBe('FIC-02');
    expect(profile.domains.map((d) => d.description)).toEqual(['Texto fictício do primeiro domínio de FIC-02.', 'Texto fictício do segundo domínio de FIC-02.']);
    expect(profile.officialPassingScore).toBe('700 de 1.000');
    expect(profile.passingScorePercent).toBe(70);
  });

  it('finds the code in another case', async () => {
    await writeGuides();
    const base = await start();
    expect((await get(`${base}/fic-01`)).status).toBe(200);
  });

  it('answers 404 CERTIFICATION_NOT_FOUND for a code with no guide, without file paths or guide text in the response', async () => {
    await writeGuides();
    const base = await start();
    const { status, body } = await get(`${base}/NAO-EXISTE`);
    expect(status).toBe(404);
    expect((body as { code: string }).code).toBe('CERTIFICATION_NOT_FOUND');
    const text = JSON.stringify(body);
    expect(text).not.toContain(dir);
    expect(text).not.toContain('.md');
    expect(text).not.toContain('Texto fictício');
  });

  it.each([['..%2F..%2Fetc%2Fpasswd'], ['%2e%2e%2f%2e%2e%2fsecret'], ['FIC-01%2F..%2FFIC-02'], ['C%3A%5Cwindows']])('treats the code %s as a plain key: 404, nothing from the disk', async (code) => {
    await writeGuides();
    const base = await start();
    const { status, body } = await get(`${base}/${code}`);
    expect(status).toBe(404);
    expect((body as { code: string }).code).toBe('CERTIFICATION_NOT_FOUND');
  });

  it('answers 400 INVALID_CERTIFICATION_CODE for a code made only of spaces', async () => {
    await writeGuides();
    const base = await start();
    const { status, body } = await get(`${base}/%20%20`);
    expect(status).toBe(400);
    expect((body as { code: string }).code).toBe('INVALID_CERTIFICATION_CODE');
  });

  it('DOES NOT START with an invalid guide (weights adding up to 99): the application cannot even be created', async () => {
    await writeFile(join(dir, 'exemplo-fic-01.md'), guide('Exemplo', 'FIC-01', '59'));
    const error = await Test.createTestingModule({ imports: [CertificationsModule] })
      .overrideProvider(GUIDES_DIR_TOKEN)
      .useValue(dir)
      .compile()
      .catch((e: unknown) => e);
    expect((error as Error).message).toContain('INVALID_WEIGHTS_SUM');
    expect((error as Error).message).toContain('exemplo-fic-01.md');
  });
});
