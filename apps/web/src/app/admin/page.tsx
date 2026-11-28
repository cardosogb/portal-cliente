"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  getAdminOverview,
  getAuditLog,
  getSession,
  logout as apiLogout,
  type AdminOverview,
  type AuditEntry,
  type Session,
} from "@/lib/api";
import { formatDatePtBR, statusLabel } from "@portal/shared";
import { Logo } from "@/components/Logo";
import { WarningIcon, SearchIcon } from "@/components/Icons";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

function statusPillClass(status: string): string {
  if (status === "concluido") return "pill pill-ok";
  if (status === "suspenso") return "pill pill-neutral";
  return "pill pill-action";
}

function daysSinceLabel(days: number | null): string {
  if (days === null) return "sem movimentação registrada";
  if (days === 0) return "hoje";
  if (days === 1) return "ontem";
  return `há ${days} dias`;
}

// Com dados reais o escritório pode ter milhares de processos — sem
// paginar, a tabela inteira (e a página) fica enorme e pesada de rolar.
const PAGE_SIZE = 100;

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [auditLog, setAuditLog] = useState<AuditEntry[] | null>(null);
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    getSession().then((session) => {
      if (!session) {
        router.push("/");
        return;
      }
      if (session.role !== "escritorio") {
        router.push("/dashboard");
        return;
      }
      setSession(session);
      getAdminOverview().then(setData);
    });
  }, [router]);

  // Primeira sincronização com o ADVBOX (~30 mil processos) pode levar
  // alguns minutos — em vez de deixar a pessoa com a tela "carregando" ou
  // uma tabela vazia sem explicação, tenta de novo sozinho de tempos em
  // tempos até os dados chegarem.
  useEffect(() => {
    if (!data?.syncing) return;
    const timer = setTimeout(() => getAdminOverview().then(setData), 15_000);
    return () => clearTimeout(timer);
  }, [data?.syncing]);

  function toggleAuditLog() {
    setShowAuditLog((v) => !v);
    if (!auditLog) getAuditLog().then((d) => setAuditLog(d.entries));
  }

  function logout() {
    apiLogout().finally(() => router.push("/"));
  }

  const normalizedSearch = search.trim().toLowerCase();
  const filteredRows = data?.rows.filter(
    (r) =>
      !normalizedSearch ||
      r.clientName.toLowerCase().includes(normalizedSearch) ||
      r.processNumber.toLowerCase().includes(normalizedSearch)
  );

  const totalPages = Math.max(1, Math.ceil((filteredRows?.length ?? 0) / PAGE_SIZE));
  // Se uma busca reduz o total de páginas, não deixa a página atual
  // "sumir" num número que não existe mais.
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows?.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const rangeStart = filteredRows && filteredRows.length > 0 ? (safePage - 1) * PAGE_SIZE + 1 : 0;
  const rangeEnd = filteredRows ? Math.min(safePage * PAGE_SIZE, filteredRows.length) : 0;

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  return (
    <div>
      <nav className="top-nav">
        <Logo height={36} variant="icon" href="/admin" />
        <button className="btn-secondary" onClick={logout} style={{ color: "var(--white)", borderColor: "#3a4a6b" }}>
          Sair
        </button>
      </nav>
      <main className="container">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", flexWrap: "wrap", gap: 8 }}>
          <div>
            <h1 className="serif" style={{ marginBottom: 4 }}>Painel interno</h1>
            <p style={{ margin: "0 0 20px", color: "var(--text-muted)", fontSize: "0.9rem" }}>
              Visão da equipe do escritório — não é o que o cliente vê.
            </p>
          </div>
          {session?.staffAccessLevel === "executivo" && (
            <Link href="/admin/executivo" className="btn-primary" style={{ textDecoration: "none" }}>
              Dashboard executivo
            </Link>
          )}
        </div>
        {!data && <p>Carregando…</p>}
        {data?.syncing && (
          <div className="card" style={{ marginBottom: 20, borderColor: "#e8c78a", background: "#fbf3e4" }}>
            <p style={{ margin: 0, fontWeight: 600 }}>Sincronizando com o ADVBOX…</p>
            <p style={{ margin: "4px 0 0", fontSize: "0.85rem", color: "var(--text-muted)" }}>
              Primeira sincronização depois do servidor subir — com ~30 mil processos, pode levar alguns minutos.
              Essa página atualiza sozinha quando terminar.
            </p>
          </div>
        )}
        {data && (
          <>
            <div
              className="card"
              style={{
                marginBottom: 20,
                borderColor: data.staleProcessesCount > 0 ? "#e8c78a" : undefined,
                background: data.staleProcessesCount > 0 ? "#fbf3e4" : undefined,
              }}
            >
              <p style={{ margin: 0, fontSize: "0.85rem", color: "var(--text-muted)" }}>
                Processos sem movimentação há mais de {data.staleDaysThreshold} dias
              </p>
              <p style={{ margin: "4px 0 0", fontSize: "2rem", fontWeight: 700, color: data.staleProcessesCount > 0 ? "var(--wine)" : "var(--text)" }}>
                {data.staleProcessesCount}
              </p>
              <p style={{ margin: "4px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                Calculado a partir da última movimentação registrada no ADVBOX — atualiza sozinho, sem precisar editar nada aqui.
              </p>
            </div>

            <h2 className="serif" style={{ marginBottom: 10 }}>Clientes e processos</h2>

            <div className="admin-search-bar">
              <svg className="admin-search-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                <path d="M21 21L16.65 16.65" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                type="text"
                placeholder="Buscar por cliente ou número do processo..."
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  className="admin-search-clear"
                  onClick={() => handleSearchChange("")}
                  aria-label="Limpar busca"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="admin-search-meta">
              <span>
                {filteredRows && filteredRows.length > 0 ? (
                  <>
                    Mostrando <strong>{rangeStart}–{rangeEnd}</strong> de{" "}
                    {search ? (
                      <>
                        <strong>{filteredRows.length}</strong> de {data.rows.length} processos
                      </>
                    ) : (
                      <>
                        <strong>{data.rows.length}</strong> processos
                      </>
                    )}
                  </>
                ) : search ? (
                  <>
                    <strong>0</strong> de {data.rows.length} processos
                  </>
                ) : (
                  <>
                    <strong>{data.rows.length}</strong> processos no total
                  </>
                )}
              </span>
            </div>

            <div className="card" style={{ overflowX: "auto", marginBottom: 20, padding: 0 }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Cliente</th>
                    <th>Processo</th>
                    <th>Advogado</th>
                    <th>Última movimentação</th>
                    <th>Último acesso</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {pagedRows && pagedRows.length > 0 ? (
                    pagedRows.map((r) => (
                      <tr key={r.processNumber}>
                        <td>
                          <div className="admin-client-cell">
                            <span className="admin-avatar">{initials(r.clientName)}</span>
                            <span>{r.clientName}</span>
                          </div>
                        </td>
                        <td style={{ fontVariantNumeric: "tabular-nums" }}>{r.processNumber}</td>
                        <td>{r.lawyerName}</td>
                        <td>
                          {r.isStale ? (
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "var(--wine)", fontWeight: 600 }}>
                              <WarningIcon /> {daysSinceLabel(r.daysSinceLastMovement)}
                            </span>
                          ) : (
                            <span style={{ color: "var(--text-muted)" }}>{daysSinceLabel(r.daysSinceLastMovement)}</span>
                          )}
                        </td>
                        <td>{r.lastAccessAt ? formatDatePtBR(r.lastAccessAt) : "—"}</td>
                        <td>
                          <span className={statusPillClass(r.status)}>{statusLabel(r.status)}</span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6}>
                        <div className="admin-empty-state">
                          <div className="icon"><SearchIcon /></div>
                          Nenhum cliente ou processo encontrado para &ldquo;{search}&rdquo;.
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="table-scroll-hint">→ Arraste a tabela para o lado para ver todas as colunas.</p>

            {totalPages > 1 && (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, marginBottom: 24 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage <= 1}
                  style={{ minHeight: 44 }}
                >
                  ← Anterior
                </button>
                <span style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                  Página {safePage} de {totalPages}
                </span>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage >= totalPages}
                  style={{ minHeight: 44 }}
                >
                  Próxima →
                </button>
              </div>
            )}

            <h2 className="serif">Satisfação consolidada por advogado</h2>
            <div className="stagger-fade" style={{ display: "grid", gap: 8 }}>
              {data.satisfaction.map((s) => (
                <div key={s.lawyerName} className="card" style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{s.lawyerName}</span>
                  <span>{s.averageScore.toFixed(1)} ★ ({s.responseCount} respostas)</span>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 24 }}>
              <button className="btn-secondary" onClick={toggleAuditLog}>
                {showAuditLog ? "Ocultar" : "Ver"} log de acessos ao painel
              </button>
              <p style={{ margin: "6px 0 0", fontSize: "0.78rem", color: "var(--text-muted)" }}>
                Registro de quem acessou o painel interno e quando — para transparência e auditoria.
              </p>
              {showAuditLog && (
                <div className="card" style={{ overflowX: "auto", marginTop: 12, padding: 0 }}>
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Quando</th>
                        <th>Quem</th>
                        <th>Ação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!auditLog && (
                        <tr>
                          <td colSpan={3}>Carregando…</td>
                        </tr>
                      )}
                      {auditLog?.map((entry, i) => (
                        <tr key={i}>
                          <td style={{ fontVariantNumeric: "tabular-nums" }}>
                            {new Date(entry.at).toLocaleString("pt-BR")}
                          </td>
                          <td>{entry.staffName}</td>
                          <td style={{ fontFamily: "monospace", fontSize: "0.8rem" }}>{entry.action}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
