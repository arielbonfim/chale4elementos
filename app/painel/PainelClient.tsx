"use client";

import { useEffect, useState, useCallback } from "react";

interface AnalyticsData {
  days: number;
  realtimeUsers: number;
  summary: {
    activeUsers: number;
    pageViews: number;
    sessions: number;
    avgSessionDuration: number;
    bounceRate: number;
  };
  daily: { date: string; users: number; views: number }[];
  pages: { path: string; views: number; users: number }[];
  sources: { source: string; sessions: number; users: number }[];
  devices: { device: string; users: number }[];
}

function formatDuration(seconds: number): string {
  const s = Math.round(seconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}m ${rem.toString().padStart(2, "0")}s`;
}

function formatPercent(val: number): string {
  return `${(val * 100).toFixed(1)}%`;
}

const DEVICE_LABELS: Record<string, string> = {
  mobile: "Celular",
  desktop: "Computador",
  tablet: "Tablet",
};

export default function PainelClient({ initialAuth }: { initialAuth: boolean }) {
  const [authed, setAuthed] = useState(initialAuth);
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState("");

  const loadAnalytics = useCallback(async (period: number) => {
    setLoading(true);
    setFetchError("");
    try {
      const res = await fetch(`/api/painel/analytics?days=${period}`);
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        setFetchError(json.error || "Erro ao carregar estatísticas.");
        return;
      }
      setData(json);
    } catch {
      setFetchError("Não foi possível conectar ao servidor.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authed) {
      loadAnalytics(days);
    }
  }, [authed, days, loadAnalytics]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/painel/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error || "Usuário ou senha inválidos.");
        return;
      }
      setAuthed(true);
      setPassword("");
    } catch {
      setLoginError("Erro de conexão. Tente novamente.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/painel/logout", { method: "POST" });
    setAuthed(false);
    setData(null);
  }

  if (!authed) {
    return (
      <main className="min-h-screen bg-[#111311] text-[#f4f1ea] flex items-center justify-center px-4">
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#181b18] p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <p className="text-xs uppercase tracking-[0.25em] text-[#c5a880]">
              Chalé 4 Elementos
            </p>
            <h1 className="mt-2 text-2xl font-light tracking-tight">
              Painel de Estatísticas
            </h1>
            <p className="mt-1 text-sm text-white/50">
              Acesso restrito
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-white/60 mb-1.5">
                Usuário
              </label>
              <input
                type="text"
                value={user}
                onChange={(e) => setUser(e.target.value)}
                required
                autoComplete="username"
                className="w-full rounded-lg border border-white/15 bg-[#111311] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#c5a880] transition"
                placeholder="Digite seu usuário"
              />
            </div>

            <div>
              <label className="block text-xs uppercase tracking-wider text-white/60 mb-1.5">
                Senha
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                className="w-full rounded-lg border border-white/15 bg-[#111311] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#c5a880] transition"
                placeholder="Digite sua senha"
              />
            </div>

            {loginError && (
              <p className="text-xs text-red-400 bg-red-950/40 border border-red-500/20 rounded-lg px-3 py-2">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-lg bg-[#c5a880] py-2.5 text-sm font-medium text-[#111311] hover:bg-[#d4ba94] disabled:opacity-50 transition cursor-pointer"
            >
              {loggingIn ? "Entrando..." : "Entrar"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const maxDailyViews = Math.max(
    1,
    ...(data?.daily.map((d) => d.views) ?? [1])
  );
  const totalDeviceUsers = Math.max(
    1,
    data?.devices.reduce((acc, d) => acc + d.users, 0) ?? 1
  );

  return (
    <main className="min-h-screen bg-[#111311] text-[#f4f1ea] px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Header */}
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-white/10 pb-6">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-[#c5a880]">
              Chalé 4 Elementos
            </p>
            <h1 className="mt-1 text-2xl md:text-3xl font-light tracking-tight">
              Estatísticas do Site
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-950/30 px-3 py-1.5 text-xs text-emerald-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                {loading && !data ? "—" : data?.realtimeUsers ?? 0} online agora
              </span>
            </div>

            <div className="flex rounded-lg border border-white/10 bg-[#181b18] p-1">
              {([7, 30, 90] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setDays(p)}
                  className={`px-3 py-1.5 text-xs rounded-md transition cursor-pointer ${
                    days === p
                      ? "bg-[#c5a880] text-[#111311] font-medium"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  {p} dias
                </button>
              ))}
            </div>

            <button
              onClick={() => loadAnalytics(days)}
              disabled={loading}
              className="rounded-lg border border-white/10 bg-[#181b18] px-3.5 py-2 text-xs text-white/80 hover:border-white/25 transition cursor-pointer disabled:opacity-50"
            >
              {loading ? "Atualizando..." : "Atualizar"}
            </button>

            <button
              onClick={handleLogout}
              className="rounded-lg border border-white/10 px-3.5 py-2 text-xs text-white/60 hover:text-white hover:border-white/25 transition cursor-pointer"
            >
              Sair
            </button>
          </div>
        </header>

        {fetchError && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-4 text-sm text-amber-200">
            {fetchError}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="rounded-2xl border border-white/10 bg-[#181b18] p-5">
            <p className="text-xs text-white/50">Visitantes únicos</p>
            <p className="mt-2 text-2xl md:text-3xl font-light text-[#c5a880]">
              {loading && !data ? "—" : data?.summary.activeUsers.toLocaleString("pt-BR") ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#181b18] p-5">
            <p className="text-xs text-white/50">Visualizações</p>
            <p className="mt-2 text-2xl md:text-3xl font-light">
              {loading && !data ? "—" : data?.summary.pageViews.toLocaleString("pt-BR") ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#181b18] p-5">
            <p className="text-xs text-white/50">Sessões</p>
            <p className="mt-2 text-2xl md:text-3xl font-light">
              {loading && !data ? "—" : data?.summary.sessions.toLocaleString("pt-BR") ?? 0}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#181b18] p-5">
            <p className="text-xs text-white/50">Tempo médio</p>
            <p className="mt-2 text-2xl md:text-3xl font-light">
              {loading && !data
                ? "—"
                : formatDuration(data?.summary.avgSessionDuration ?? 0)}
            </p>
          </div>
          <div className="col-span-2 lg:col-span-1 rounded-2xl border border-white/10 bg-[#181b18] p-5">
            <p className="text-xs text-white/50">Taxa de rejeição</p>
            <p className="mt-2 text-2xl md:text-3xl font-light">
              {loading && !data
                ? "—"
                : formatPercent(data?.summary.bounceRate ?? 0)}
            </p>
          </div>
        </section>

        {/* Daily Chart */}
        <section className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-medium text-white/80">
              Visualizações por dia (últimos {days} dias)
            </h2>
            <span className="text-xs text-white/40">GA4</span>
          </div>

          {!data || data.daily.length === 0 ? (
            <p className="py-12 text-center text-sm text-white/40">
              {loading
                ? "Carregando gráfico..."
                : "Ainda não há dados registrados neste período. Como a tag acabou de ser instalada, os primeiros acessos aparecerão aqui em breve."}
            </p>
          ) : (
            <div className="flex h-48 items-end gap-1.5 overflow-x-auto pt-4">
              {data.daily.map((d) => {
                const heightPct = Math.max(4, Math.round((d.views / maxDailyViews) * 100));
                return (
                  <div
                    key={d.date}
                    className="group flex flex-1 min-w-[14px] flex-col items-center gap-1.5"
                    title={`${d.date}: ${d.views} visualizações (${d.users} visitantes)`}
                  >
                    <div className="relative flex w-full flex-1 items-end justify-center">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full max-w-[26px] rounded-t bg-[#c5a880]/80 group-hover:bg-[#c5a880] transition-all"
                      />
                    </div>
                    <span className="text-[10px] text-white/40 hidden sm:block">
                      {d.date}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Bottom Grid: Sources, Pages, Devices */}
        <section className="grid gap-6 md:grid-cols-3">
          {/* Origem do tráfego */}
          <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
            <h2 className="mb-4 text-sm font-medium text-white/80">
              Origem do tráfego
            </h2>
            {!data || data.sources.length === 0 ? (
              <p className="text-xs text-white/40">Sem dados no período.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {data.sources.map((s) => (
                  <li
                    key={s.source}
                    className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0"
                  >
                    <span className="truncate text-white/80 pr-2">{s.source}</span>
                    <span className="text-xs text-[#c5a880] shrink-0">
                      {s.sessions} sessões
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Páginas mais acessadas */}
          <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
            <h2 className="mb-4 text-sm font-medium text-white/80">
              Páginas mais acessadas
            </h2>
            {!data || data.pages.length === 0 ? (
              <p className="text-xs text-white/40">Sem dados no período.</p>
            ) : (
              <ul className="space-y-3 text-sm">
                {data.pages.map((p) => (
                  <li
                    key={p.path}
                    className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0"
                  >
                    <span className="truncate text-white/80 pr-2">{p.path}</span>
                    <span className="text-xs text-[#c5a880] shrink-0">
                      {p.views} views
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Dispositivos */}
          <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
            <h2 className="mb-4 text-sm font-medium text-white/80">
              Dispositivos
            </h2>
            {!data || data.devices.length === 0 ? (
              <p className="text-xs text-white/40">Sem dados no período.</p>
            ) : (
              <div className="space-y-4">
                {data.devices.map((dev) => {
                  const pct = Math.round((dev.users / totalDeviceUsers) * 100);
                  return (
                    <div key={dev.device}>
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-white/80">
                          {DEVICE_LABELS[dev.device] || dev.device}
                        </span>
                        <span className="text-white/50">
                          {dev.users} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${pct}%` }}
                          className="h-full rounded-full bg-[#c5a880]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
