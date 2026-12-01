# AWS Certified Cloud Practitioner (CLF-C02)

> Fonte: Guia do exame AWS Certified Cloud Practitioner (CLF-C02), versão 1.2, em português, publicado pela AWS.
> Tempo de prova: página oficial da certificação na AWS (o guia não informa a duração).
> As descrições dos domínios são resumos das declarações de tarefa do guia, escritos pela autora.
> Regras do perfil: `docs/REGRAS_DO_PRODUTO.md`, seção 5.

## Perfil da prova

| Campo | Valor | Origem |
| --- | --- | --- |
| Provedor | AWS | guia oficial |
| Nome da certificação | AWS Certified Cloud Practitioner | guia oficial |
| Código da prova | CLF-C02 | guia oficial |
| Versão do guia | 1.2 | guia oficial |
| Total de questões da prova | 65 | guia oficial |
| Tamanhos do simulado geral | 25, 65 | decisão da autora: tamanhos oferecidos no StudyForge |
| Tempo (minutos) | 90 | decisão da autora: duração informada na página oficial da prova na AWS, porque o guia não informa o tempo |
| Nota de corte (%) | 70 | decisão da autora: conversão para percentual da pontuação oficial de 700 na escala de 100 a 1.000 |
| Pontuação oficial de aprovação | 700 de 1.000 | guia oficial |

Notas:

- O total de 65 questões é a soma das 50 perguntas pontuadas com as 15 não avaliadas, como o guia descreve.
- Os pesos dos domínios se referem ao conteúdo pontuado.

### Tipos de questão

| Nº de alternativas | Nº de corretas | Origem |
| --- | --- | --- |
| 4 | 1 | guia oficial |
| 5 | 2 | decisão da autora: o guia diz duas ou mais corretas entre cinco ou mais opções; o StudyForge usa 5 alternativas com 2 corretas |

### Domínios e pesos

| Código | Nome | Peso (%) | Origem |
| --- | --- | --- | --- |
| D1 | Conceitos da nuvem | 24 | guia oficial |
| D2 | Segurança e conformidade | 30 | guia oficial |
| D3 | Tecnologia e serviços da nuvem | 34 | guia oficial |
| D4 | Cobrança, preços e suporte | 12 | guia oficial |

## Descrição do conteúdo de cada domínio

### D1: Conceitos da nuvem

Benefícios da nuvem AWS: proposta de valor, vantagens da infraestrutura global (rapidez para implantar e alcance mundial), alta disponibilidade, elasticidade e agilidade.

Princípios de design: o AWS Well-Architected Framework e seus pilares (excelência operacional, segurança, confiabilidade, eficiência de desempenho, otimização de custos e sustentabilidade), e as diferenças entre eles.

Migração para a nuvem: estratégias de adoção e recursos que apoiam a jornada; componentes do AWS Cloud Adoption Framework (AWS CAF), como redução de risco do negócio, melhoria de desempenho em ESG, aumento de receita e de eficiência operacional; estratégias de migração, como replicação de banco de dados e uso do AWS Snowball.

Economia da nuvem: custos fixos comparados com variáveis, custos de ambientes on-premises, modelos de licenciamento (BYOL comparado com licença incluída), dimensionamento correto, benefícios da automação e economia de escala.

### D2: Segurança e conformidade

Modelo de responsabilidade compartilhada: o que cabe à AWS, o que cabe ao cliente, o que é dividido entre os dois, e como essa divisão muda conforme o serviço (por exemplo, Amazon EC2, Amazon RDS e AWS Lambda).

Segurança, governança e conformidade: onde encontrar informações de conformidade (AWS Artifact); requisitos que variam por localização, setor e serviço; criptografia em trânsito e em repouso; proteção de recursos com Amazon Inspector, AWS Security Hub, Amazon GuardDuty e AWS Shield; monitoramento, auditoria e logs com Amazon CloudWatch, AWS CloudTrail, AWS Audit Manager e AWS Config.

Gerenciamento de acesso: AWS IAM com usuários, grupos e políticas gerenciadas ou personalizadas; princípio do menor privilégio; proteção do usuário-raiz e tarefas que só ele pode fazer; autenticação multifator (MFA), Centro de Identidade do IAM, perfis entre contas e identidade federada; chaves de acesso, políticas de senha e armazenamento de credenciais com AWS Secrets Manager e AWS Systems Manager.

Componentes e recursos de segurança: AWS WAF, AWS Firewall Manager, AWS Shield e Amazon GuardDuty; produtos de segurança de terceiros no AWS Marketplace; fontes de informação de segurança (AWS Knowledge Center, AWS Security Center e blog de segurança da AWS); uso do AWS Trusted Advisor para identificar problemas de segurança.

### D3: Tecnologia e serviços da nuvem

Implantação e operação: acesso programático (APIs, SDKs e CLI), Console de Gerenciamento da AWS e infraestrutura como código; quando usar operações pontuais ou processos repetíveis; modelos de implantação em nuvem, híbrido e on-premises.

Infraestrutura global: Regiões, Zonas de Disponibilidade e locais de borda, e a relação entre eles; alta disponibilidade com várias Zonas de Disponibilidade, que não compartilham pontos únicos de falha; quando usar várias Regiões (recuperação de desastres, continuidade do negócio, baixa latência e soberania de dados).

Computação: tipos de instância do Amazon EC2; contêineres com Amazon ECS e Amazon EKS; computação sem servidor com AWS Fargate e AWS Lambda; auto scaling para elasticidade; finalidade dos balanceadores de carga.

Banco de dados: bancos hospedados no EC2 comparados com bancos gerenciados; relacionais (Amazon RDS e Amazon Aurora), NoSQL (Amazon DynamoDB) e em memória (Amazon ElastiCache); migração com AWS DMS e AWS SCT.

Rede: componentes de uma VPC (sub-redes e gateways); segurança na VPC (ACLs de rede, grupos de segurança e Amazon Inspector); finalidade do Amazon Route 53; conectividade com AWS VPN e AWS Direct Connect.

Armazenamento: armazenamento de objetos e classes do Amazon S3; armazenamento em bloco (Amazon EBS e armazenamento de instância); serviços de arquivos (Amazon EFS e Amazon FSx); AWS Storage Gateway; políticas de ciclo de vida e AWS Backup.

IA, machine learning e analytics: Amazon SageMaker IA, Amazon Lex e Amazon Kendra; Amazon Athena, Amazon Kinesis, AWS Glue e Amazon QuickSight.

Outras categorias: integração de aplicações (Amazon EventBridge, Amazon SNS e Amazon SQS); aplicações empresariais (Amazon Connect e Amazon SES); AWS Support; ferramentas do desenvolvedor (AWS CodeBuild, AWS CodePipeline e AWS X-Ray); computação para usuário final (Amazon AppStream 2.0, Amazon WorkSpaces e Amazon WorkSpaces Secure Browser); frontend web e móvel (AWS Amplify e AWS AppSync); IoT (AWS IoT Core).

### D4: Cobrança, preços e suporte

Modelos de preço: opções de compra de computação (sob demanda, instâncias reservadas, spot, Savings Plans, hosts dedicados, instâncias dedicadas e reserva de capacidade); flexibilidade das instâncias reservadas e seu comportamento no AWS Organizations; custos de transferência de dados recebidos e enviados, entre Regiões ou dentro da mesma Região; preços das opções e níveis de armazenamento.

Cobrança, orçamento e custos: AWS Budgets, AWS Cost Explorer e Calculadora de Preços da AWS; faturamento consolidado e alocação de custos no AWS Organizations; tags de alocação de custos e sua relação com os Relatórios de custo e uso da AWS.

Suporte e recursos técnicos: documentação, whitepapers e blogs nos sites oficiais; AWS Knowledge Center, AWS re:Post e recomendações da AWS; planos do AWS Support; AWS Trusted Advisor, AWS Health Dashboard e API do AWS Health; equipe de confiança e segurança da AWS para denunciar abuso; Rede de Parceiros da AWS, AWS Marketplace, AWS Professional Services e arquitetos de soluções.
