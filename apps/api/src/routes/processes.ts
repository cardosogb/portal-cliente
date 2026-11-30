import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { advboxClient } from "../integrations/advboxAdapter";
import { requireAuth, signDownloadToken, verifyDownloadToken, type AuthedRequest } from "../auth";
import { validateParams } from "../middleware/validate";
import { asyncHandler } from "../middleware/asyncHandler";

export const processesRouter = Router();

processesRouter.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

processesRouter.get(
  "/",
  requireAuth,
  asyncHandler(async (req: AuthedRequest, res) => {
    if (!req.session?.clientId) {
      return res.status(403).json({ error: "Sessão sem cliente associado." });
    }
    const processes = await advboxClient.listProcessesByClient(req.session.clientId);
    return res.json({ processes });
  })
);

const processIdParams = z.object({
  id: z.string().min(1, "Identificador de processo inválido."),
});

/**
 * O cliente só pode ver o próprio processo (checagem de `clientId`); a
 * equipe do escritório pode ver qualquer um — ela já enxerga todos os
 * processos de forma agregada em `/admin/overview`, então ver o detalhe
 * de um processo específico (linha do tempo, documentos) não é uma
 * informação nova pra ela, só a mesma visão que o cliente tem do próprio
 * caso. Concedido por papel (`role === "escritorio"`), não para uma
 * pessoa específica — qualquer conta de equipe legítima tem isso, igual
 * já acontece com o painel interno.
 */
function canViewProcess(process: { clientId: string }, session: AuthedRequest["session"]): boolean {
  if (!session) return false;
  if (session.role === "escritorio") return true;
  return process.clientId === session.clientId;
}

processesRouter.get(
  "/:id",
  requireAuth,
  validateParams(processIdParams),
  asyncHandler(async (req: AuthedRequest, res) => {
    const process = await advboxClient.getProcess(req.params.id);
    if (!process || !canViewProcess(process, req.session)) {
      return res.status(404).json({ error: "Processo não encontrado." });
    }
    return res.json({ process });
  })
);

const documentDownloadParams = z.object({
  id: z.string().min(1, "Identificador de processo inválido."),
  docId: z.string().min(1, "Identificador de documento inválido."),
});

/**
 * Emite o token de download (ver auth.ts) depois de checar aqui, com a
 * sessão normal, que a pessoa pode ver esse processo e que o documento é
 * dele. O link de download em si usa esse token, não a sessão.
 */
processesRouter.get(
  "/:id/documents/:docId/download-token",
  requireAuth,
  validateParams(documentDownloadParams),
  asyncHandler(async (req: AuthedRequest, res) => {
    const process = await advboxClient.getProcess(req.params.id);
    if (!process || !canViewProcess(process, req.session)) {
      return res.status(404).json({ error: "Processo não encontrado." });
    }
    const belongsToProcess = process.documents.some((d) => d.id === req.params.docId);
    if (!belongsToProcess) {
      return res.status(404).json({ error: "Documento não encontrado." });
    }
    const token = signDownloadToken(req.params.id, req.params.docId);
    return res.json({ token });
  })
);

/**
 * Clicar num link de download é uma navegação comum (`<a href>` ou
 * `window.open`), que não manda cabeçalho `Authorization`. Por isso esta
 * rota não usa `requireAuth`: a permissão já foi checada em
 * `/download-token`, acima, e o token aqui (`?token=`) só serve pra ESTE
 * documento por 5 minutos — diferente da sessão de 7 dias, não dá pra
 * reusar pra mais nada caso vaze em histórico do navegador ou log de proxy.
 */
processesRouter.get(
  "/:id/documents/:docId/download",
  validateParams(documentDownloadParams),
  asyncHandler(async (req: AuthedRequest, res) => {
    const token = req.query.token;
    if (typeof token !== "string" || !verifyDownloadToken(token, req.params.id, req.params.docId)) {
      return res.status(401).json({ error: "Link de download inválido ou expirado." });
    }
    const url = await advboxClient.getDocumentDownloadUrl(req.params.docId);
    if (!url) {
      return res.status(404).json({ error: "Documento não encontrado." });
    }
    return res.redirect(url);
  })
);
