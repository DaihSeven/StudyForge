/**
 * Exame FICTÍCIO (certificação, domínios, pesos, tempo e nota de corte inventados), movido do web na Fatia 3.
 * Some quando houver o banco geral real (Fatia 4). É dado, não regra: quem valida é a `FictitiousExamSource`.
 */
export const FICTITIOUS_EXAM: unknown = {
  "fictitious": true,
  "notice": "FICTÍCIO: certificação, domínios, pesos, tempo e nota de corte são inventados para a Fatia 1. Não valem para nenhuma prova real.",
  "profile": {
    "certification": {
      "provider": "Exemplo",
      "name": "Fundamentos Digitais (fictícia)",
      "code": "EXEMPLO-FD"
    },
    "guideVersion": "ficticia-1",
    "totalQuestions": 25,
    "examSizes": [
      25
    ],
    "domains": [
      {
        "id": "d1",
        "name": "Conceitos e hábitos digitais",
        "description": "Noções básicas de uso do computador, de arquivos e de aplicativos.",
        "weightPercent": 40
      },
      {
        "id": "d2",
        "name": "Segurança de contas",
        "description": "Cuidados com senhas, verificação em duas etapas e golpes por mensagem.",
        "weightPercent": 28
      },
      {
        "id": "d3",
        "name": "Cópias de segurança",
        "description": "Cópias de segurança: o que são, onde guardá-las e com que frequência fazê-las.",
        "weightPercent": 20
      },
      {
        "id": "d4",
        "name": "Redes domésticas",
        "description": "Conceitos e cuidados com a rede e o Wi-Fi de casa.",
        "weightPercent": 12
      }
    ],
    "questionTypes": [
      {
        "alternatives": 4,
        "correct": 1
      },
      {
        "alternatives": 5,
        "correct": 2
      }
    ],
    "durationMinutes": 30,
    "passingScorePercent": 70
  },
  "questions": [
    {
      "id": "q01",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual é a função principal de um navegador de internet?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Exibir páginas e aplicações da web a partir de endereços",
          "isCorrect": true
        },
        {
          "letter": "B",
          "text": "Aumentar a velocidade do processador",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Prolongar a vida da bateria do notebook",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Substituir o sistema operacional",
          "isCorrect": false
        }
      ],
      "explanation": "O navegador pede ao servidor o conteúdo de um endereço e o exibe na tela. Ele não muda o processador, a bateria nem o sistema operacional."
    },
    {
      "id": "q02",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual extensão de arquivo indica, em geral, um documento em formato PDF?",
      "alternatives": [
        {
          "letter": "A",
          "text": ".xlsx",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": ".pdf",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": ".mp3",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": ".zip",
          "isCorrect": false
        }
      ],
      "explanation": "A extensão .pdf é a usada para documentos nesse formato. .xlsx é planilha, .mp3 é áudio e .zip é um arquivo compactado."
    },
    {
      "id": "q03",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual das opções é um exemplo de armazenamento em nuvem?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Um pendrive guardado no bolso",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Um serviço que guarda arquivos em servidores acessados pela internet",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": "Um HD externo na gaveta",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "A memória RAM do computador",
          "isCorrect": false
        }
      ],
      "explanation": "Na nuvem os arquivos ficam em servidores remotos, acessados pela internet. Pendrive, HD externo e RAM são armazenamento local."
    },
    {
      "id": "q04",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual destas unidades de armazenamento é a maior?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Megabyte",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Kilobyte",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Byte",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Gigabyte",
          "isCorrect": true
        }
      ],
      "explanation": "A ordem crescente é byte, kilobyte, megabyte e gigabyte. Por isso o gigabyte é a maior das quatro."
    },
    {
      "id": "q05",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Em um documento online, a opção \"qualquer pessoa com o link pode ver\" significa que:",
      "alternatives": [
        {
          "letter": "A",
          "text": "só você consegue abrir o documento",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "apenas pessoas convidadas por e-mail conseguem abrir",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "quem receber o link consegue abrir, mesmo sem convite",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "o documento é apagado depois do primeiro acesso",
          "isCorrect": false
        }
      ],
      "explanation": "Com essa opção o link funciona como uma chave: quem o receber abre o documento. Para restringir, é preciso convidar pessoas específicas."
    },
    {
      "id": "q06",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "O que fazem, em sequência, os atalhos Ctrl+C e Ctrl+V na maioria dos programas?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Recortam e apagam o arquivo original",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Copiam a seleção e colam onde o cursor estiver",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": "Fecham o programa e abrem outro",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Salvam e imprimem o documento",
          "isCorrect": false
        }
      ],
      "explanation": "Ctrl+C copia o que está selecionado e Ctrl+V cola no ponto do cursor. Para recortar, em vez de copiar, o atalho é Ctrl+X."
    },
    {
      "id": "q07",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual prática ajuda a manter o computador seguro e funcionando bem?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Adiar as atualizações para sempre",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Desligar o antivírus para ganhar velocidade",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Abrir todos os anexos que chegam por e-mail",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Instalar as atualizações do sistema e dos programas",
          "isCorrect": true
        }
      ],
      "explanation": "As atualizações corrigem falhas de segurança e erros. Adiar, desligar a proteção ou abrir anexos desconhecidos aumenta o risco."
    },
    {
      "id": "q08",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "O que é uma extensão de navegador?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Um cabo para ligar a internet",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Um tipo de vírus",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Um complemento que acrescenta funções ao navegador",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "O endereço de um site",
          "isCorrect": false
        }
      ],
      "explanation": "Extensões são pequenos programas instalados no navegador para acrescentar funções. Convém instalar só as de fontes confiáveis."
    },
    {
      "id": "q09",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 5,
        "correct": 2
      },
      "statement": "Quais duas ações ajudam a liberar espaço de armazenamento em um celular?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Apagar fotos e vídeos duplicados",
          "isCorrect": true
        },
        {
          "letter": "B",
          "text": "Aumentar o brilho da tela",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Desinstalar aplicativos que você não usa mais",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "Trocar o papel de parede",
          "isCorrect": false
        },
        {
          "letter": "E",
          "text": "Ligar o modo avião",
          "isCorrect": false
        }
      ],
      "explanation": "Fotos duplicadas e aplicativos sem uso ocupam espaço e podem ser removidos. Brilho, papel de parede e modo avião não mudam o espaço livre."
    },
    {
      "id": "q10",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d1",
      "type": {
        "alternatives": 5,
        "correct": 2
      },
      "statement": "Quais duas opções são dispositivos de entrada de dados em um computador?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Teclado",
          "isCorrect": true
        },
        {
          "letter": "B",
          "text": "Caixa de som",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Monitor",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Mouse",
          "isCorrect": true
        },
        {
          "letter": "E",
          "text": "Impressora",
          "isCorrect": false
        }
      ],
      "explanation": "Teclado e mouse enviam comandos ao computador, por isso são de entrada. Caixa de som, monitor e impressora são de saída."
    },
    {
      "id": "q11",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d2",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual destas senhas é a mais difícil de adivinhar?",
      "alternatives": [
        {
          "letter": "A",
          "text": "12345678",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "senha",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Uma frase longa com palavras sem relação entre si",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "Seu nome e o ano em que nasceu",
          "isCorrect": false
        }
      ],
      "explanation": "Frases longas e sem relação com você são difíceis de adivinhar e de testar por tentativa. As outras opções estão entre as mais usadas ou são previsíveis."
    },
    {
      "id": "q12",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d2",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Para que serve a verificação em duas etapas?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Deixar a senha mais curta",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Exigir uma segunda confirmação além da senha",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": "Apagar a conta depois de dois acessos",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Acelerar o login",
          "isCorrect": false
        }
      ],
      "explanation": "Ela pede um segundo fator, como um código no celular. Mesmo que a senha vaze, a conta continua protegida por essa confirmação."
    },
    {
      "id": "q13",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d2",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Você recebe um e-mail dizendo que sua conta será bloqueada e pedindo que \"confirme os dados\" por um link. O que fazer primeiro?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Clicar no link e informar a senha depressa",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Entrar no site pelo endereço que você já conhece, sem usar o link",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": "Encaminhar o e-mail para todos os contatos",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Responder ao e-mail informando a senha",
          "isCorrect": false
        }
      ],
      "explanation": "Mensagens com urgência e links são sinais comuns de golpe. Acessar o site pelo endereço que você já conhece evita cair em uma página falsa."
    },
    {
      "id": "q14",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d2",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "O que é phishing?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Um tipo de cópia de segurança",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Um golpe que tenta enganar a pessoa para obter dados ou senhas",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": "Um programa que limpa o disco",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Uma forma de compactar arquivos",
          "isCorrect": false
        }
      ],
      "explanation": "Phishing é a tentativa de enganar a vítima, em geral com mensagens falsas, para que ela entregue dados ou senhas."
    },
    {
      "id": "q15",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d2",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Por que não é recomendado usar a mesma senha em vários serviços?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Porque os serviços bloqueiam senhas repetidas",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Porque, se uma senha vazar, as outras contas ficam expostas",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": "Porque senhas repetidas deixam a internet lenta",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Porque a lei proíbe repetir senhas",
          "isCorrect": false
        }
      ],
      "explanation": "Quando um serviço vaza senhas, golpistas testam a mesma combinação em outros serviços. Senhas diferentes limitam o estrago a uma conta."
    },
    {
      "id": "q16",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d2",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual é a função de um gerenciador de senhas?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Guardar as senhas de forma protegida e ajudar a criar senhas únicas",
          "isCorrect": true
        },
        {
          "letter": "B",
          "text": "Aumentar a velocidade da internet",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Enviar suas senhas aos amigos",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Impedir qualquer atualização do sistema",
          "isCorrect": false
        }
      ],
      "explanation": "O gerenciador guarda as senhas protegidas por uma senha mestra e gera senhas longas e diferentes para cada serviço."
    },
    {
      "id": "q17",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d2",
      "type": {
        "alternatives": 5,
        "correct": 2
      },
      "statement": "Quais duas atitudes protegem uma conta em rede social?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Ativar a verificação em duas etapas",
          "isCorrect": true
        },
        {
          "letter": "B",
          "text": "Compartilhar a senha com um amigo de confiança",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Usar uma senha que só existe para essa conta",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "Anotar a senha em um papel colado no monitor",
          "isCorrect": false
        },
        {
          "letter": "E",
          "text": "Aceitar qualquer pedido de acesso",
          "isCorrect": false
        }
      ],
      "explanation": "A segunda etapa e uma senha exclusiva reduzem o risco de invasão. Compartilhar a senha, deixá-la à vista ou aceitar qualquer pedido enfraquece a proteção."
    },
    {
      "id": "q18",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d3",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "O que é um backup?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Uma cópia dos dados guardada separadamente do original",
          "isCorrect": true
        },
        {
          "letter": "B",
          "text": "A exclusão definitiva de arquivos",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Um tipo de senha",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Uma conexão sem fio",
          "isCorrect": false
        }
      ],
      "explanation": "Backup é uma cópia dos dados guardada em outro lugar. Se o original se perder ou estragar, é possível restaurar a partir da cópia."
    },
    {
      "id": "q19",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d3",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual é o maior risco de guardar o único backup no mesmo computador do original?",
      "alternatives": [
        {
          "letter": "A",
          "text": "O backup fica mais lento de abrir",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "O backup ocupa menos espaço",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Se o computador falhar ou for roubado, original e cópia se perdem juntos",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "Não há nenhum risco",
          "isCorrect": false
        }
      ],
      "explanation": "Uma cópia no mesmo equipamento não protege contra defeito, roubo ou vírus que atinjam o computador inteiro."
    },
    {
      "id": "q20",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d3",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "A regra 3-2-1 de backup recomenda:",
      "alternatives": [
        {
          "letter": "A",
          "text": "3 senhas, 2 contas e 1 telefone",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "3 cópias dos dados, em 2 tipos de mídia, com 1 cópia fora do local principal",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": "3 arquivos por pasta, 2 pastas e 1 disco",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Um backup por dia, dois por mês e três por ano",
          "isCorrect": false
        }
      ],
      "explanation": "A regra 3-2-1 pede três cópias, em dois tipos de mídia diferentes, e uma delas em outro local, para sobreviver a defeitos e a desastres."
    },
    {
      "id": "q21",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d3",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Com que frequência convém copiar arquivos que mudam todos os dias?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Uma vez a cada cinco anos",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Só quando o computador estragar",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Nunca, porque o computador guarda tudo",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Em uma frequência que combine com o quanto você aceita perder, como diariamente",
          "isCorrect": true
        }
      ],
      "explanation": "O que acontece entre um backup e o próximo pode ser perdido. Quanto mais os arquivos mudam, mais curto deve ser o intervalo."
    },
    {
      "id": "q22",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d3",
      "type": {
        "alternatives": 5,
        "correct": 2
      },
      "statement": "Quais duas opções são destinos possíveis para um backup?",
      "alternatives": [
        {
          "letter": "A",
          "text": "HD externo",
          "isCorrect": true
        },
        {
          "letter": "B",
          "text": "Cabo HDMI",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Serviço de armazenamento em nuvem",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "Teclado",
          "isCorrect": false
        },
        {
          "letter": "E",
          "text": "Placa de som",
          "isCorrect": false
        }
      ],
      "explanation": "HD externo e armazenamento em nuvem guardam arquivos e servem de destino. Cabo, teclado e placa de som não guardam dados."
    },
    {
      "id": "q23",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d4",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual é o papel do roteador em uma casa?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Gerar eletricidade para os aparelhos",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Armazenar as fotos da família",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Conectar os dispositivos entre si e à internet",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "Imprimir documentos",
          "isCorrect": false
        }
      ],
      "explanation": "O roteador distribui a conexão da internet para os aparelhos da casa, por cabo ou por Wi-Fi."
    },
    {
      "id": "q24",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d4",
      "type": {
        "alternatives": 4,
        "correct": 1
      },
      "statement": "Qual cuidado melhora a segurança do Wi-Fi de casa?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Manter a senha de fábrica do roteador",
          "isCorrect": false
        },
        {
          "letter": "B",
          "text": "Trocar a senha padrão do roteador e usar uma senha forte no Wi-Fi",
          "isCorrect": true
        },
        {
          "letter": "C",
          "text": "Deixar a rede sem senha",
          "isCorrect": false
        },
        {
          "letter": "D",
          "text": "Divulgar a senha nas redes sociais",
          "isCorrect": false
        }
      ],
      "explanation": "Senhas de fábrica são conhecidas e redes abertas deixam qualquer pessoa entrar. Trocar as duas senhas dificulta o acesso indevido."
    },
    {
      "id": "q25",
      "certificationCode": "EXEMPLO-FD",
      "domainId": "d4",
      "type": {
        "alternatives": 5,
        "correct": 2
      },
      "statement": "Quais duas situações podem deixar a conexão Wi-Fi lenta?",
      "alternatives": [
        {
          "letter": "A",
          "text": "Muitos aparelhos usando a rede ao mesmo tempo",
          "isCorrect": true
        },
        {
          "letter": "B",
          "text": "Usar uma senha forte",
          "isCorrect": false
        },
        {
          "letter": "C",
          "text": "Roteador longe, com paredes no caminho",
          "isCorrect": true
        },
        {
          "letter": "D",
          "text": "Trocar o nome da rede",
          "isCorrect": false
        },
        {
          "letter": "E",
          "text": "Atualizar o firmware do roteador",
          "isCorrect": false
        }
      ],
      "explanation": "Muitos aparelhos dividem a mesma banda, e distância e paredes enfraquecem o sinal. Senha forte, nome da rede e atualização não deixam a rede lenta."
    }
  ]
};
