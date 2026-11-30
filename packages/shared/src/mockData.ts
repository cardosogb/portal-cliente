import type { Client, LegalProcess, SatisfactionSurveyResult, StaffUser } from "./types";

export const mockClients: Client[] = [
  {
    id: "cli_maria",
    name: "Maria Souza",
    cpf: "123.456.789-09",
    birthDate: "1988-04-12",
    email: "maria.souza@example.com",
    phone: "+55 11 91234-5678",
    lastAccessAt: "2026-09-20T14:32:00-03:00",
  },
  {
    id: "cli_joao",
    name: "João Pereira",
    cpf: "987.654.321-00",
    birthDate: "1975-11-30",
    email: "joao.pereira@example.com",
    phone: "+55 11 99876-5432",
    lastAccessAt: "2026-08-11T09:10:00-03:00",
  },
];

/**
 * Contas do escritório com acesso ao painel interno. O login identifica
 * automaticamente esse perfil pelo CPF ou telefone — não existe cadastro
 * manual dentro do portal nem um botão para "entrar como equipe".
 *
 * `accessLevel: "executivo"` é quem vê o dashboard de desenvolvimento do
 * escritório (equipe + processos), em /admin/executivo — hoje só
 * TI, Diretor(a) e CEO.
 */
export const mockStaffUsers: StaffUser[] = [
  {
    id: "staff_leandro",
    name: "Leandro Fernando Miranda",
    title: "CEO",
    cpf: "",
    // Telefone veio do cadastro de usuários do ADVBOX (/settings); sem CPF
    // cadastrado lá, o login é só por telefone + nascimento.
    phone: "+55 27 99612-0707",
    birthDate: "1981-10-07",
    email: "leandro@fernandomiranda.com.br",
    accessLevel: "executivo",
  },
  {
    id: "staff_michelle",
    name: "Michelle Santos Cardoso",
    title: "Diretora",
    cpf: "",
    phone: "+55 27 99822-5354",
    // Só o dia/mês (27/05) foi informado — ano é só um valor plausível.
    birthDate: "1985-05-27",
    email: "financeiro@fernandomiranda.com.br",
    accessLevel: "executivo",
  },
  {
    id: "staff_kamila",
    name: "Kamila Oliveira",
    title: "Gestora",
    cpf: "",
    phone: "+55 27 99872-9483",
    // Só o dia/mês (06/12) foi informado — ano é só um valor plausível.
    birthDate: "1985-12-06",
    email: "previdenciario@fernandomiranda.com.br",
    accessLevel: "executivo",
  },
  {
    id: "staff_larissa",
    name: "Larissa Nascimento",
    title: "Gestora",
    cpf: "",
    phone: "+55 27 99708-8709",
    // Só o dia/mês (06/05) foi informado — ano é só um valor plausível.
    birthDate: "1985-05-06",
    email: "previdenciario02@fernandomiranda.com.br",
    accessLevel: "executivo",
  },
  {
    id: "staff_patricia",
    name: "Patricia Silva da Cruz",
    title: "Gestora",
    cpf: "",
    phone: "+55 27 99810-9208",
    // Só o dia/mês (29/10) foi informado — ano é só um valor plausível.
    birthDate: "1985-10-29",
    email: "trabalhista@fernandomiranda.com.br",
    accessLevel: "executivo",
  },
  {
    id: "staff_gabriel",
    name: "Gabriel Cardoso",
    title: "Proprietário e Analista",
    cpf: "",
    // Telefone do cadastro de usuários do ADVBOX (/settings), mesmo padrão
    // de login do resto da equipe (telefone + nascimento, sem CPF).
    phone: "+55 27 99694-1400",
    // Só o dia/mês (18/10) importa pro login — ano é só um valor plausível.
    birthDate: "1995-10-18",
    email: "suporte@fernandomiranda.com.br",
    accessLevel: "executivo",
  },
];

export const mockProcesses: LegalProcess[] = [
  {
    id: "proc_trabalhista_1",
    clientId: "cli_maria",
    number: "0001234-56.2026.5.02.0001",
    area: "trabalhista",
    court: "1ª Vara do Trabalho",
    status: "em_andamento",
    currentPhase: "Instrução",
    startedAt: "2026-07-30",
    lawyerName: "Dra. Fernanda Lima",
    nextAction: {
      type: "acao",
      text: "Envie o comprovante de endereço atualizado até 30/09 para o processo seguir sem atrasos.",
      dueDate: "2026-09-30",
    },
    forecast:
      "Processos como este costumam levar entre 10 e 16 meses até a sentença. Seu processo está no mês 2.",
    // Nenhuma movimentação desde 05/09 — mais de 15 dias, então aparece
    // como "parado" no painel interno (demonstra o aviso).
    lastMovementAt: "2026-09-05",
    timeline: [
      {
        id: "tl_1",
        date: "2026-09-05",
        plainText: "Seu advogado enviou um documento importante ao processo.",
        explanation:
          "Seu advogado analisou os documentos que a empresa apresentou e respondeu oficialmente a eles no processo, reforçando o seu lado antes da fase de provas. Você não precisa fazer nada agora — é só andamento normal do processo.",
        originalText:
          "Juntada de petição intercorrente com manifestação sobre os documentos apresentados pela parte reclamada.",
      },
      {
        id: "tl_2",
        date: "2026-08-22",
        plainText: "A empresa (parte contrária) respondeu ao processo.",
        explanation:
          "A empresa apresentou a defesa dela, contestando o que você pediu. Isso é uma etapa normal e esperada do processo — agora seu advogado vai analisar os argumentos e preparar a próxima manifestação.",
        originalText:
          "Juntada de contestação apresentada pela reclamada, com preliminares e mérito.",
      },
      {
        id: "tl_3",
        date: "2026-07-30",
        plainText: "O processo foi formalmente aberto na Justiça do Trabalho.",
        explanation:
          "Seu pedido foi registrado oficialmente e distribuído para a 1ª Vara do Trabalho. A partir daqui, a empresa vai ser notificada para se manifestar, dando início ao andamento do processo.",
        originalText:
          "Distribuição da reclamação trabalhista à 1ª Vara do Trabalho.",
      },
    ],
    documents: [
      {
        id: "doc_1",
        title: "Petição inicial",
        category: "peticao",
        uploadedAt: "2026-07-30",
        url: "/documents/proc_trabalhista_1/peticao-inicial.pdf",
        sizeKb: 412,
      },
      {
        id: "doc_2",
        title: "Contestação da parte contrária",
        category: "outro",
        uploadedAt: "2026-08-22",
        url: "/documents/proc_trabalhista_1/contestacao.pdf",
        sizeKb: 289,
      },
    ],
  },
  {
    id: "proc_previdenciario_1",
    clientId: "cli_maria",
    number: "0007890-12.2026.4.03.0002",
    area: "previdenciario",
    court: "3ª Vara Federal",
    status: "concluido",
    currentPhase: "Sentença",
    startedAt: "2026-03-02",
    concludedAt: "2026-09-01",
    lawyerName: "Dr. Ricardo Alves",
    nextAction: {
      type: "ok",
      text: "Nenhuma ação necessária. Seu processo foi encerrado com sucesso.",
    },
    forecast:
      "Este processo foi concluído em 6 meses, dentro da média para casos semelhantes.",
    lastMovementAt: "2026-09-01",
    timeline: [
      {
        id: "tl_4",
        date: "2026-06-14",
        plainText: "O INSS apresentou sua defesa no processo.",
        explanation:
          "O INSS respondeu ao seu pedido de benefício, apresentando os argumentos dele. Agora o juiz vai analisar as informações dos dois lados antes de decidir. Você não precisa fazer nada agora.",
        originalText: "Juntada de contestação apresentada pelo INSS.",
      },
      {
        id: "tl_5",
        date: "2026-03-02",
        plainText: "O processo foi formalmente aberto na Justiça Federal.",
        explanation:
          "Seu pedido foi registrado oficialmente e distribuído para a 3ª Vara Federal. A partir daqui, o INSS vai ser notificado para se manifestar sobre o seu pedido.",
        originalText: "Distribuição da ação previdenciária à 3ª Vara Federal.",
      },
    ],
    documents: [
      {
        id: "doc_3",
        title: "Sentença",
        category: "decisao",
        uploadedAt: "2026-09-01",
        url: "/documents/proc_previdenciario_1/sentenca.pdf",
        sizeKb: 198,
      },
    ],
  },
];

export const mockSatisfaction: SatisfactionSurveyResult[] = [
  { lawyerName: "Dra. Fernanda Lima", averageScore: 4.7, responseCount: 32 },
  { lawyerName: "Dr. Ricardo Alves", averageScore: 4.9, responseCount: 21 },
];
