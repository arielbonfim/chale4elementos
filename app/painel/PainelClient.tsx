"use client";

import { useEffect, useState, useCallback } from "react";
import CityMap from "./CityMap";

interface AnalyticsData {
  days: number;
  realtimeUsers: number;
  realtime: {
    activeUsers: number;
    minutes: { label: string; users: number }[];
    events: { name: string; count: number }[];
    pages: { title: string; views: number }[];
    cities: { city: string; users: number }[];
  };
  summary: {
    activeUsers: number;
    newUsers: number;
    pageViews: number;
    sessions: number;
    eventCount: number;
    avgSessionDuration: number;
    bounceRate: number;
  };
  daily: { date: string; users: number; views: number }[];
  pages: { path: string; views: number; users: number }[];
  sources: { source: string; sessions: number; users: number }[];
  devices: { device: string; users: number }[];
  cities: { city: string; users: number }[];
  events: { name: string; count: number }[];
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

  const [tab, setTab] = useState<"geral" | "realtime">("geral");
  const [days, setDays] = useState<7 | 30 | 90>(30);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string>("");
  const [fetchError, setFetchError] = useState("");

  const loadAnalytics = useCallback(async (period: number, silent = false) => {
    if (!silent) setLoading(true);
    setFetchError("");
    try {
      const res = await fetch(`/api/painel/analytics?days=${period}`);
      if (res.status === 401) {
        setAuthed(false);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        if (!silent) setFetchError(json.error || "Erro ao carregar estatísticas.");
        return;
      }
      setData(json);
      setLastUpdated(
        new Date().toLocaleTimeString("pt-BR", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } catch {
      if (!silent) setFetchError("Não foi possível conectar ao servidor.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authed) return;
    loadAnalytics(days);
    const intervalMs = tab === "realtime" ? 15000 : 60000;
    const timer = setInterval(() => {
      loadAnalytics(days, true);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [authed, days, tab, loadAnalytics]);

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
            <p className="mt-1 text-sm text-white/50">Acesso restrito</p>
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

  const maxDailyViews = Math.max(1, ...(data?.daily.map((d) => d.views) ?? [1]));
  const maxMinuteUsers = Math.max(
    1,
    ...(data?.realtime.minutes.map((m) => m.users) ?? [1])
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
            {lastUpdated && (
              <p className="mt-1 text-xs text-white/40">
                Última atualização: {lastUpdated}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => setTab("realtime")}
              className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs transition cursor-pointer ${
                tab === "realtime"
                  ? "border-emerald-400 bg-emerald-950/60 text-emerald-200 font-medium"
                  : "border-emerald-500/30 bg-emerald-950/30 text-emerald-300 hover:border-emerald-400/60"
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>
                Tempo real: {loading && !data ? "—" : data?.realtimeUsers ?? 0}
              </span>
            </button>

            <button
              onClick={() => setTab("geral")}
              className={`rounded-lg border px-3 py-1.5 text-xs transition cursor-pointer ${
                tab === "geral"
                  ? "border-[#c5a880] bg-[#c5a880] text-[#111311] font-medium"
                  : "border-white/10 bg-[#181b18] text-white/70 hover:text-white"
              }`}
            >
              Visão Geral
            </button>

            {tab === "geral" && (
              <div className="flex rounded-lg border border-white/10 bg-[#181b18] p-1">
                {([7, 30, 90] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setDays(p)}
                    className={`px-3 py-1 text-xs rounded-md transition cursor-pointer ${
                      days === p
                        ? "bg-[#c5a880] text-[#111311] font-medium"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    {p} dias
                  </button>
                ))}
              </div>
            )}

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

        {tab === "realtime" ? (
          <div className="space-y-6">
            <section className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl border border-emerald-500/20 bg-[#181b18] p-6">
                <p className="text-xs text-white/50">
                  Usuários ativos nos últimos 30 minutos
                </p>
                <p className="mt-2 text-4xl font-light text-emerald-400">
                  {loading && !data ? "—" : data?.realtime.activeUsers ?? 0}
                </p>
              </div>
              <div className="md:col-span-2 rounded-2xl border border-white/10 bg-[#181b18] p-6">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white/80">
                    Usuários ativos por minuto (últimos 30 min)
                  </h2>
                  <span className="text-xs text-white/40">Tempo real</span>
                </div>
                <div className="flex h-28 items-end gap-1 pt-2">
                  {(data?.realtime.minutes ?? []).map((m) => {
                    const h =
                      m.users === 0
                        ? 4
                        : Math.max(12, Math.round((m.users / maxMinuteUsers) * 100));
                    return (
                      <div
                        key={m.label}
                        title={`${m.label}: ${m.users} usuário(s)`}
                        className="flex flex-1 flex-col items-center justify-end h-full"
                      >
                        <div
                          style={{ height: `${h}%` }}
                          className={`w-full rounded-t ${
                            m.users > 0 ? "bg-emerald-400" : "bg-white/10"
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1 flex justify-between text-[10px] text-white/40">
                  <span>-29 min</span>
                  <span>-15 min</span>
                  <span>agora</span>
                </div>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6 md:col-span-2 lg:col-span-3">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white/80">
                    Mapa de visitantes (últimos {days} dias)
                  </h2>
                  <span className="text-xs text-white/40">OpenStreetMap</span>
                </div>
                <CityMap cities={data?.cities ?? []} accentColor="#c5a880" />
              </div>
            </section>

            <section className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-medium text-white/80">
                  Mapa de visitantes em tempo real
                </h2>
                <span className="text-xs text-white/40">OpenStreetMap</span>
              </div>
              <CityMap cities={data?.realtime.cities ?? []} accentColor="#34d399" />
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6 md:col-span-2 lg:col-span-3">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white/80">
                    Mapa de visitantes (últimos {days} dias)
                  </h2>
                  <span className="text-xs text-white/40">OpenStreetMap</span>
                </div>
                <CityMap cities={data?.cities ?? []} accentColor="#c5a880" />
              </div>
            </section>

            <section className="grid gap-6 md:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
                <h2 className="mb-4 text-sm font-medium text-white/80">
                  Eventos em tempo real
                </h2>
                {!data || data.realtime.events.length === 0 ? (
                  <p className="text-xs text-white/40">Sem eventos nos últimos 30 min.</p>
                ) : (
                  <ul className="space-y-3 text-sm">
                    {data.realtime.events.map((ev) => (
                      <li
                        key={ev.name}
                        className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0"
                      >
                        <span className="truncate text-white/80 pr-2">{ev.name}</span>
                        <span className="text-xs text-emerald-400 shrink-0">
                          {ev.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
                <h2 className="mb-4 text-sm font-medium text-white/80">
                  Páginas em tempo real
                </h2>
                {!data || data.realtime.pages.length === 0 ? (
                  <p className="text-xs text-white/40">Sem visualizações nos últimos 30 min.</p>
                ) : (
                  <ul className="space-y-3 text-sm">
                    {data.realtime.pages.map((p) => (
                      <li
                        key={p.title}
                        className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0"
                      >
                        <span className="truncate text-white/80 pr-2">{p.title}</span>
                        <span className="text-xs text-emerald-400 shrink-0">
                          {p.views}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
                <h2 className="mb-4 text-sm font-medium text-white/80">
                  Cidades em tempo real
                </h2>
                {!data || data.realtime.cities.length === 0 ? (
                  <p className="text-xs text-white/40">Sem localização nos últimos 30 min.</p>
                ) : (
                  <ul className="space-y-3 text-sm">
                    {data.realtime.cities.map((c) => (
                      <li
                        key={c.city}
                        className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0"
                      >
                        <span className="truncate text-white/80 pr-2">{c.city}</span>
                        <span className="text-xs text-emerald-400 shrink-0">
                          {c.users}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6 md:col-span-2 lg:col-span-3">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white/80">
                    Mapa de visitantes (últimos {days} dias)
                  </h2>
                  <span className="text-xs text-white/40">OpenStreetMap</span>
                </div>
                <CityMap cities={data?.cities ?? []} accentColor="#c5a880" />
              </div>
            </section>
          </div>
        ) : (
          <>
            {/* KPI Cards */}
            <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-7">
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-4">
                <p className="text-xs text-white/50">Visitantes</p>
                <p className="mt-2 text-2xl font-light text-[#c5a880]">
                  {loading && !data ? "—" : data?.summary.activeUsers.toLocaleString("pt-BR") ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-4">
                <p className="text-xs text-white/50">Novos</p>
                <p className="mt-2 text-2xl font-light">
                  {loading && !data ? "—" : data?.summary.newUsers.toLocaleString("pt-BR") ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-4">
                <p className="text-xs text-white/50">Visualizações</p>
                <p className="mt-2 text-2xl font-light">
                  {loading && !data ? "—" : data?.summary.pageViews.toLocaleString("pt-BR") ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-4">
                <p className="text-xs text-white/50">Sessões</p>
                <p className="mt-2 text-2xl font-light">
                  {loading && !data ? "—" : data?.summary.sessions.toLocaleString("pt-BR") ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-4">
                <p className="text-xs text-white/50">Eventos</p>
                <p className="mt-2 text-2xl font-light">
                  {loading && !data ? "—" : data?.summary.eventCount.toLocaleString("pt-BR") ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-4">
                <p className="text-xs text-white/50">Tempo médio</p>
                <p className="mt-2 text-2xl font-light">
                  {loading && !data ? "—" : formatDuration(data?.summary.avgSessionDuration ?? 0)}
                </p>
              </div>
              <div className="col-span-2 sm:col-span-1 rounded-2xl border border-white/10 bg-[#181b18] p-4">
                <p className="text-xs text-white/50">Rejeição</p>
                <p className="mt-2 text-2xl font-light">
                  {loading && !data ? "—" : formatPercent(data?.summary.bounceRate ?? 0)}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6 md:col-span-2 lg:col-span-3">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white/80">
                    Mapa de visitantes (últimos {days} dias)
                  </h2>
                  <span className="text-xs text-white/40">OpenStreetMap</span>
                </div>
                <CityMap cities={data?.cities ?? []} accentColor="#c5a880" />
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
                    : "Ainda não há dados históricos neste período. Use a aba Tempo real acima para ver acessos imediatos."}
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
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6 md:col-span-2 lg:col-span-3">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white/80">
                    Mapa de visitantes (últimos {days} dias)
                  </h2>
                  <span className="text-xs text-white/40">OpenStreetMap</span>
                </div>
                <CityMap cities={data?.cities ?? []} accentColor="#c5a880" />
              </div>
            </section>

            {/* Bottom Grid */}
            <section className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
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

              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6">
                <h2 className="mb-4 text-sm font-medium text-white/80">
                  Principais cidades
                </h2>
                {!data || data.cities.length === 0 ? (
                  <p className="text-xs text-white/40">Sem dados no período.</p>
                ) : (
                  <ul className="space-y-3 text-sm">
                    {data.cities.map((c) => (
                      <li
                        key={c.city}
                        className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0 last:pb-0"
                      >
                        <span className="truncate text-white/80 pr-2">{c.city}</span>
                        <span className="text-xs text-[#c5a880] shrink-0">
                          {c.users} visitantes
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6 md:col-span-2">
                <h2 className="mb-4 text-sm font-medium text-white/80">
                  Eventos registrados
                </h2>
                {!data || data.events.length === 0 ? (
                  <p className="text-xs text-white/40">Sem dados no período.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {data.events.map((ev) => (
                      <div
                        key={ev.name}
                        className="flex items-center justify-between rounded-lg border border-white/5 bg-[#111311] px-3.5 py-2.5 text-sm"
                      >
                        <span className="truncate text-white/80 pr-2">{ev.name}</span>
                        <span className="text-xs text-[#c5a880] shrink-0">
                          {ev.count.toLocaleString("pt-BR")}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#181b18] p-6 md:col-span-2 lg:col-span-3">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-sm font-medium text-white/80">
                    Mapa de visitantes (últimos {days} dias)
                  </h2>
                  <span className="text-xs text-white/40">OpenStreetMap</span>
                </div>
                <CityMap cities={data?.cities ?? []} accentColor="#c5a880" />
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
