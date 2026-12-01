import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import type { NextFunction, Request, Response } from "express";
import type { AuthSession } from "@portal/shared";
import { isRevoked, registerSession } from "./sessionStore";

const DEV_SECRET = "dev-secret-do-not-use-in-production";
const JWT_SECRET = process.env.JWT_SECRET ?? DEV_SECRET;

export const SESSION_COOKIE = "portal_session";

/**
 * Trava a inicialização em produção se alguém esquecer de configurar um
 * `JWT_SECRET` de verdade — subir com o segredo padrão faria qualquer
 * pessoa conseguir forjar um token válido (inclusive de acesso ao painel
 * interno).
 */
export function assertProductionSecrets() {
  if (process.env.NODE_ENV === "production" && JWT_SECRET === DEV_SECRET) {
    throw new Error(
      "JWT_SECRET não configurado em produção. Defina uma variável de ambiente JWT_SECRET com um valor forte e secreto antes de subir a API."
    );
  }
}

export function signSession(session: Omit<AuthSession, "token">): { token: string; jti: string } {
  const jti = randomUUID();
  const token = jwt.sign(session, JWT_SECRET, { expiresIn: "7d", jwtid: jti });
  registerSession(jti, session);
  return { token, jti };
}

/**
 * Token separado (não é a sessão) para o link de download de um
 * documento específico. Clicar num link é uma navegação comum (`<a
 * href>`), que não manda cabeçalho `Authorization` — só cookie, que nem
 * todo front-end usa. Em vez de aceitar a sessão de 7 dias como query
 * string (ficaria em histórico do navegador e logs de proxy, servindo
 * pra qualquer coisa na API caso vazasse), esse token só abre ESTE
 * documento, expira em 5 minutos, e a permissão (dono do processo ou
 * equipe) já foi checada no momento em que ele foi emitido.
 */
export function signDownloadToken(processId: string, docId: string): string {
  return jwt.sign({ typ: "download", processId, docId }, JWT_SECRET, { expiresIn: "5m" });
}

export function verifyDownloadToken(
  token: string,
  processId: string,
  docId: string
): boolean {
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { typ?: string; processId?: string; docId?: string };
    return decoded.typ === "download" && decoded.processId === processId && decoded.docId === docId;
  } catch {
    return false;
  }
}

export interface AuthedRequest extends Request {
  session?: AuthSession;
  sessionJti?: string;
}

/**
 * Opções para o cookie de sessão. `httpOnly` impede o JavaScript da
 * página de ler o token (mitiga roubo via XSS), diferente de guardar em
 * `localStorage`.
 *
 * Em produção, site e API ficam em domínios diferentes dentro do Render
 * (ex.: portal-cliente-web.onrender.com e portal-cliente-bxd2.onrender.com
 * são "sites" distintos pra fins de cookie, mesmo sob o mesmo onrender.com
 * — igual acontece com vercel.app, github.io etc.), então o navegador só
 * manda o cookie numa chamada entre eles com `sameSite: "none"` (que exige
 * `secure`, já ligado em produção). Em desenvolvimento local os dois
 * rodam em `localhost` (mesmo site, portas diferentes), onde `"lax"`
 * já basta e evita abrir mão da proteção contra CSRF sem necessidade —
 * veja nota em routes/auth.ts sobre por que isso ainda não precisa de um
 * token CSRF separado.
 */
export function sessionCookieOptions() {
  const isProd = process.env.NODE_ENV === "production";
  const sameSite: "none" | "lax" = isProd ? "none" : "lax";
  return {
    httpOnly: true,
    secure: isProd,
    sameSite,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  };
}

/**
 * Opções para *apagar* o cookie no logout — sem `maxAge`. O
 * `res.clearCookie()` do Express recalcula `expires` a partir de
 * `maxAge` quando ele está presente nas opções, o que sobrescreve a data
 * no passado que o clearCookie tentou colocar e o cookie nunca expira de
 * verdade no navegador.
 */
export function clearSessionCookieOptions() {
  const { maxAge: _maxAge, ...rest } = sessionCookieOptions();
  return rest;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  // O site usa o cookie httpOnly (não acessível via JS); o app mobile,
  // que não tem esse conceito, manda o token por Authorization: Bearer.
  const cookieToken = req.cookies?.[SESSION_COOKIE];
  const header = req.headers.authorization;
  const bearerToken = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  const token = cookieToken ?? bearerToken;

  if (!token) {
    return res.status(401).json({ error: "Sessão ausente." });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthSession & { jti: string };
    if (isRevoked(decoded.jti)) {
      return res.status(401).json({ error: "Sessão encerrada. Entre novamente." });
    }
    req.session = decoded;
    req.sessionJti = decoded.jti;
    next();
  } catch {
    return res.status(401).json({ error: "Sessão inválida ou expirada." });
  }
}

export function requireRole(role: AuthSession["role"]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (req.session?.role !== role) {
      return res.status(403).json({ error: "Acesso não permitido para este perfil." });
    }
    next();
  };
}

/**
 * Trava adicional dentro do painel interno: além de ser da equipe
 * (`requireRole("escritorio")`), a pessoa precisa ter `accessLevel` igual
 * ao exigido. Usado para separar o dashboard de desenvolvimento do
 * escritório (hoje só TI, Diretor(a) e CEO) do painel comum que qualquer
 * advogado já tem acesso.
 */
export function requireAccessLevel(level: NonNullable<AuthSession["staffAccessLevel"]>) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (req.session?.staffAccessLevel !== level) {
      return res.status(403).json({ error: "Acesso restrito à diretoria e TI." });
    }
    next();
  };
}
