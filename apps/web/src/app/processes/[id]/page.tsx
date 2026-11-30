"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import type { LegalProcess } from "@portal/shared";
import {
  formatDatePtBR,
  areaLabel,
  phaseExplanation,
  whatsappLink,
  pendingActionWhatsappMessage,
} from "@portal/shared";
import { getDocumentDownloadUrl, getProcess, getSession } from "@/lib/api";
import { Logo } from "@/components/Logo";
import { PhaseSteps } from "@/components/PhaseSteps";
import { EmptyState } from "@/components/EmptyState";
import { HelpIcon } from "@/components/HelpIcon";
import { WarningIcon, ClipboardIcon, DocumentIcon } from "@/components/Icons";
import { Toast, useToast } from "@/components/Toast";

type Tab = "timeline" | "documentos";

const TAB_LABELS: Array<[Tab, string]> = [
  ["timeline", "Linha do tempo"],
  ["documentos", "Documentos"],
];

export default function ProcessPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [process, setProcess] = useState<LegalProcess | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("timeline");
  const [showOriginal, setShowOriginal] = useState<Record<string, boolean>>({});
  const [retryCount, setRetryCount] = useState(0);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const { message: toastMessage, showToast } = useToast();

  async function handleDownload(docId: string) {
    if (!process || downloadingId) return;
    setDownloadingId(docId);
    try {
      const url = await getDocumentDownloadUrl(process.id, docId);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch {
      showToast("Não foi possível abrir este documento agora. Tente de novo.");
    } finally {
      setDownloadingId(null);
    }
  }

  useEffect(() => {
    getSession().then((session) => {
      if (!session) {
        router.push("/");
        return;
      }
      setError(null);
      getProcess(params.id)
        .then((data) => setProcess(data.process))
        .catch((err) => setError(err instanceof Error ? err.message : "Não foi possível carregar este processo agora."));
    });
  }, [params.id, router, retryCount]);

  if (error) {
    return (
      <div>
        <nav className="top-nav">
          <Logo height={36} variant="icon" href="/dashboard" />
        </nav>
        <main className="container">
          <div
            role="alert"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
              color: "var(--wine)",
              background: "#f6e6c8",
              padding: "12px 16px",
              borderRadius: 8,
              marginBottom: 16,
            }}
          >
            <span><WarningIcon /> {error}</span>
            <button type="button" className="btn-secondary" onClick={() => setRetryCount((c) => c + 1)}>
              Tentar novamente
            </button>
          </div>
          <Link href="/dashboard" className="btn-secondary" style={{ display: "inline-block", textDecoration: "none" }}>
            ← Voltar para seus processos
          </Link>
        </main>
      </div>
    );
  }

  if (!process) {
    return (
      <div>
        <nav className="top-nav">
          <Logo height={36} variant="icon" href="/dashboard" />
        </nav>
        <main className="container">
          <div className="card">
            <div className="skeleton" style={{ width: "30%", height: 12, marginBottom: 12 }} />
            <div className="skeleton" style={{ width: "60%", height: 24, marginBottom: 12 }} />
            <div className="skeleton" style={{ width: "80%", height: 14 }} />
          </div>
        </main>
      </div>
    );
  }

  const needsAction = process.nextAction.type === "acao";
  const bannerColor =
    process.nextAction.type === "acao" ? "var(--wine)" : process.nextAction.type === "aviso" ? "var(--brass)" : "var(--forest)";

  function copyProcessNumber() {
    const number = process!.number;
    // navigator.clipboard não existe em todo navegador/contexto (ex.: acesso
    // por http:// em vez de https://, ou navegador mais antigo). Sem um
    // plano B, o botão "copia" e não dá nenhum sinal — alguém sem prática
    // com tecnologia vai achar que travou e ficar clicando sem entender.
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(number).then(
        () => showToast("Número copiado!"),
        () => copyWithFallback(number)
      );
    } else {
      copyWithFallback(number);
    }
  }

  function copyWithFallback(text: string) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    try {
      const copied = document.execCommand("copy");
      showToast(copied ? "Número copiado!" : "Não deu pra copiar automaticamente — o número é " + text);
    } catch {
      showToast("Não deu pra copiar automaticamente — o número é " + text);
    } finally {
      document.body.removeChild(textarea);
    }
  }

  return (
    <div>
      <nav className="top-nav">
        <Logo height={36} variant="icon" href="/dashboard" />
        <Link href="/dashboard" style={{ color: "var(--white)", textDecoration: "none", fontSize: "0.85rem" }}>
          ← Voltar
        </Link>
      </nav>
      <main className="container">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span className="pill pill-neutral">{areaLabel(process.area)}</span>
          <span style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>{process.court}</span>
        </div>
        {process.startedAt && (
          <p style={{ margin: "2px 0 0", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Entrou na Justiça em: {formatDatePtBR(process.startedAt)}
          </p>
        )}
        {process.lawyerName && process.lawyerName !== "—" && (
          <p style={{ margin: "2px 0 0", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            Advogado(a) responsável: {process.lawyerName}
          </p>
        )}
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <h1 className="serif" style={{ margin: "4px 0 4px", fontSize: "1.5rem", minWidth: 0, overflowWrap: "anywhere" }}>Processo nº {process.number}</h1>
          <button
            type="button"
            onClick={copyProcessNumber}
            className="btn-secondary"
            style={{ fontSize: "0.75rem", padding: "4px 10px", minHeight: 44, display: "inline-flex", alignItems: "center" }}
            title="Copiar número do processo"
          >
            <ClipboardIcon /> Copiar número
          </button>
        </div>
        <p style={{ margin: "0 0 4px", fontSize: "0.85rem", color: "var(--text-muted)" }}>
          Fase atual: <strong>{process.currentPhase}</strong>. {phaseExplanation(process.currentPhase)}
        </p>
        <PhaseSteps currentPhase={process.currentPhase} />

        <div className="card" style={{ marginBottom: 20 }}>
          <p style={{ margin: 0, fontWeight: 600, color: bannerColor }}>
            {process.nextAction.text}
          </p>
          <p style={{ margin: "8px 0 0", fontSize: "0.85rem", color: "var(--text-muted)" }}>{process.forecast}</p>
          {needsAction && (
            <a
              href={whatsappLink(pendingActionWhatsappMessage(process.number, process.nextAction.text))}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-whatsapp"
              style={{ marginTop: 14 }}
            >
              <WhatsappIcon /> Enviar pelo WhatsApp do escritório
            </a>
          )}
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          {TAB_LABELS.map(([key, label]) => (
            <button
              key={key}
              className={tab === key ? "btn-primary" : "btn-secondary"}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>

        <div key={tab} className="fade-up">
        {tab === "timeline" && (
          <div className="stagger-fade" style={{ display: "grid", gap: 12 }}>
            {process.timeline.map((event) => (
              <div key={event.id} className="card">
                <p style={{ margin: 0, fontSize: "0.8rem", color: "var(--text-muted)" }}>{formatDatePtBR(event.date)}</p>
                <p style={{ margin: "6px 0 4px", fontWeight: 600 }}>{event.plainText}</p>
                <p style={{ margin: "0 0 10px", fontSize: "0.9rem", color: "var(--text-muted)" }}>{event.explanation}</p>
                <button
                  className="btn-secondary"
                  style={{ fontSize: "0.8rem", padding: "6px 12px", minHeight: 44 }}
                  onClick={() => setShowOriginal((s) => ({ ...s, [event.id]: !s[event.id] }))}
                >
                  {showOriginal[event.id] ? "Ocultar texto original" : "Ver texto original do processo"}
                </button>
                {showOriginal[event.id] && (
                  <p style={{ marginTop: 10, fontSize: "0.85rem", fontStyle: "italic", color: "var(--text-muted)" }}>
                    {event.originalText}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "documentos" && (
          <div className="stagger-fade" style={{ display: "grid", gap: 8 }}>
            {process.documents.length === 0 ? (
              <EmptyState
                icon={<DocumentIcon />}
                title="Nenhum documento disponível ainda."
                description="Assim que o escritório anexar um documento ao processo, ele aparece aqui."
              />
            ) : (
              process.documents.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => handleDownload(doc.id)}
                  disabled={downloadingId === doc.id}
                  className="card"
                  style={{ display: "block", width: "100%", textAlign: "left", border: "none", cursor: "pointer" }}
                >
                  <span style={{ display: "block" }}>{doc.title}</span>
                  <span style={{ display: "block", marginTop: 4, fontSize: "0.8rem", color: "var(--text-muted)" }}>
                    {downloadingId === doc.id
                      ? "Abrindo…"
                      : `${formatDatePtBR(doc.uploadedAt)} · ${doc.sizeKb} KB`}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        </div>

        <p style={{ marginTop: 32, fontSize: "0.8rem", textAlign: "center" }}>
          <Link href="/ajuda" style={{ color: "var(--text-muted)", display: "inline-flex", alignItems: "center" }}>
            <HelpIcon /> Dúvidas sobre o que você está vendo aqui?
          </Link>
        </p>
      </main>
      <Toast message={toastMessage} />
    </div>
  );
}

function WhatsappIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ verticalAlign: "-3px", marginRight: 6 }}>
      <path
        fill="currentColor"
        d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.43 1.32 4.92L2.05 22l5.31-1.39a9.87 9.87 0 0 0 4.68 1.19h.01c5.46 0 9.9-4.45 9.9-9.9 0-2.65-1.03-5.13-2.9-7A9.82 9.82 0 0 0 12.04 2Zm0 1.67c2.19 0 4.25.85 5.8 2.4a8.2 8.2 0 0 1 2.41 5.84c0 4.55-3.7 8.24-8.24 8.24a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.15.83.84-3.07-.2-.31a8.18 8.18 0 0 1-1.26-4.37c0-4.55 3.7-8.23 8.29-8.23Zm-3.9 4.4c-.16 0-.42.06-.64.31s-.85.83-.85 2.02.87 2.34.99 2.5c.12.16 1.7 2.6 4.13 3.65.58.25 1.03.4 1.38.51.58.18 1.11.16 1.53.1.47-.07 1.44-.59 1.64-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.46-.28-.24-.12-1.44-.71-1.66-.79-.22-.08-.39-.12-.55.12-.16.24-.63.79-.77.95-.14.16-.28.18-.52.06-.24-.12-1.02-.38-1.94-1.2-.72-.64-1.2-1.43-1.34-1.67-.14-.24-.01-.37.11-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.55-1.36-.77-1.86-.2-.48-.4-.42-.55-.43h-.1Z"
      />
    </svg>
  );
}
