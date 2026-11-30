/**
 * Fonte de dados de quem trabalha no escritório (equipe interna).
 *
 * A equipe real vem de `STAFF_DIRECTORY_JSON` (variável de ambiente, nunca
 * commitada — ver apps/api/.env, gitignored) em vez de estar no código-fonte:
 * nomes, telefone e data de nascimento da equipe executiva são credenciais
 * de login de verdade, e um arquivo versionado no git é visível pra
 * qualquer pessoa com acesso ao repositório, hoje ou no futuro. Sem essa
 * variável definida (modo demo/local, sem token do ADVBOX), cai numa
 * equipe fictícia só para testar o painel interno.
 *
 * IMPORTANTE: não existe (nem deve existir) cadastro manual de funcionário
 * dentro do portal. A identificação usa CPF OU telefone (o que for mais
 * fácil para a pessoa lembrar) + data de nascimento (DDMM), no mesmo
 * padrão do login do cliente.
 */
import { onlyDigits, birthDateToDDMM, type StaffUser } from "@portal/shared";

export interface StaffDirectoryClient {
  getStaffByIdentifierAndBirthDate(
    identifier: string,
    birthDateDDMM: string
  ): Promise<StaffUser | null>;
  listStaff(): Promise<StaffUser[]>;
}

/**
 * Equipe de demonstração — só usada quando `STAFF_DIRECTORY_JSON` não está
 * definida (modo mock/local, sem dados reais). Nomes e dados claramente
 * fictícios, de propósito.
 */
const DEMO_STAFF_USERS: StaffUser[] = [
  {
    id: "demo_staff_advogado",
    name: "Leandro Miranda",
    title: "Advogado",
    cpf: "111.222.333-96",
    phone: "+55 27 99821-0707",
    birthDate: "1980-07-22",
    email: "leandro@example.com",
    accessLevel: "padrao",
  },
  {
    id: "demo_staff_diretora",
    name: "Camila Fontes",
    title: "Diretora",
    cpf: "333.444.555-16",
    phone: "+55 27 98822-3344",
    birthDate: "1978-05-09",
    email: "diretoria@example.com",
    accessLevel: "executivo",
  },
  {
    id: "demo_staff_ceo",
    name: "Fernando Miranda",
    title: "CEO",
    cpf: "444.555.666-27",
    phone: "+55 27 98833-4455",
    birthDate: "1972-11-03",
    email: "fernando@example.com",
    accessLevel: "executivo",
  },
];

function loadStaffUsers(): StaffUser[] {
  const raw = process.env.STAFF_DIRECTORY_JSON;
  if (!raw) return DEMO_STAFF_USERS;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error("não é uma lista");
    return parsed as StaffUser[];
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[staffDirectory] STAFF_DIRECTORY_JSON inválida, usando equipe de demonstração:", err);
    return DEMO_STAFF_USERS;
  }
}

/**
 * Compara só os últimos 11 dígitos (DDD + número), pois o telefone
 * cadastrado costuma incluir o código do país (+55) e a pessoa digita só
 * o número local no login.
 */
function samePhone(a: string, b: string): boolean {
  const da = onlyDigits(a).slice(-11);
  const db = onlyDigits(b).slice(-11);
  return da.length === 11 && da === db;
}

class EnvStaffDirectoryClient implements StaffDirectoryClient {
  async getStaffByIdentifierAndBirthDate(
    identifier: string,
    birthDateDDMM: string
  ): Promise<StaffUser | null> {
    const idDigits = onlyDigits(identifier);
    const staff = loadStaffUsers().find(
      (s) => onlyDigits(s.cpf) === idDigits || samePhone(s.phone, identifier)
    );
    if (!staff || birthDateToDDMM(staff.birthDate) !== birthDateDDMM) return null;
    return staff;
  }

  async listStaff(): Promise<StaffUser[]> {
    return loadStaffUsers();
  }
}

export const staffDirectory: StaffDirectoryClient = new EnvStaffDirectoryClient();
