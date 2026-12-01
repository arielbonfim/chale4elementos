import { NextResponse } from "next/server";
import { BetaAnalyticsDataClient } from "@google-analytics/data";
import { isAuthenticated } from "@/lib/painel-auth";

function getClient() {
  const clientEmail = process.env.GA4_CLIENT_EMAIL;
  const privateKey = process.env.GA4_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!clientEmail || !privateKey) {
    throw new Error("Credenciais do Google Analytics não configuradas.");
  }

  return new BetaAnalyticsDataClient({
    credentials: {
      client_email: clientEmail,
      private_key: privateKey,
    },
  });
}

export async function GET(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const propertyId = process.env.GA4_PROPERTY_ID;
  if (!propertyId) {
    return NextResponse.json(
      { error: "GA4_PROPERTY_ID não configurado." },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawDays = Number(searchParams.get("days") || "30");
  const days = [7, 30, 90].includes(rawDays) ? rawDays : 30;
  const dateRange = { startDate: `${days}daysAgo`, endDate: "today" };
  const property = `properties/${propertyId}`;

  try {
    const client = getClient();

    const [summaryRes, dailyRes, pagesRes, sourcesRes, devicesRes, realtimeRes] =
      await Promise.all([
        client.runReport({
          property,
          dateRanges: [dateRange],
          metrics: [
            { name: "activeUsers" },
            { name: "screenPageViews" },
            { name: "sessions" },
            { name: "averageSessionDuration" },
            { name: "bounceRate" },
          ],
        }),
        client.runReport({
          property,
          dateRanges: [dateRange],
          dimensions: [{ name: "date" }],
          metrics: [{ name: "activeUsers" }, { name: "screenPageViews" }],
          orderBys: [{ dimension: { dimensionName: "date" } }],
        }),
        client.runReport({
          property,
          dateRanges: [dateRange],
          dimensions: [{ name: "pagePath" }],
          metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
          orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
          limit: 8,
        }),
        client.runReport({
          property,
          dateRanges: [dateRange],
          dimensions: [{ name: "sessionSource" }],
          metrics: [{ name: "sessions" }, { name: "activeUsers" }],
          orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
          limit: 8,
        }),
        client.runReport({
          property,
          dateRanges: [dateRange],
          dimensions: [{ name: "deviceCategory" }],
          metrics: [{ name: "activeUsers" }],
          orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        }),
        client
          .runRealtimeReport({
            property,
            metrics: [{ name: "activeUsers" }],
          })
          .catch(() => [{ rows: [] }]),
      ]);

    const summaryRow = summaryRes[0].rows?.[0]?.metricValues ?? [];
    const summary = {
      activeUsers: Number(summaryRow[0]?.value ?? 0),
      pageViews: Number(summaryRow[1]?.value ?? 0),
      sessions: Number(summaryRow[2]?.value ?? 0),
      avgSessionDuration: Number(summaryRow[3]?.value ?? 0),
      bounceRate: Number(summaryRow[4]?.value ?? 0),
    };

    const daily = (dailyRes[0].rows ?? []).map((row) => {
      const rawDate = row.dimensionValues?.[0]?.value ?? "";
      const formatted =
        rawDate.length === 8
          ? `${rawDate.slice(6, 8)}/${rawDate.slice(4, 6)}`
          : rawDate;
      return {
        date: formatted,
        users: Number(row.metricValues?.[0]?.value ?? 0),
        views: Number(row.metricValues?.[1]?.value ?? 0),
      };
    });

    const pages = (pagesRes[0].rows ?? []).map((row) => ({
      path: row.dimensionValues?.[0]?.value ?? "/",
      views: Number(row.metricValues?.[0]?.value ?? 0),
      users: Number(row.metricValues?.[1]?.value ?? 0),
    }));

    const sources = (sourcesRes[0].rows ?? []).map((row) => ({
      source: row.dimensionValues?.[0]?.value || "(direto)",
      sessions: Number(row.metricValues?.[0]?.value ?? 0),
      users: Number(row.metricValues?.[1]?.value ?? 0),
    }));

    const devices = (devicesRes[0].rows ?? []).map((row) => ({
      device: row.dimensionValues?.[0]?.value ?? "outro",
      users: Number(row.metricValues?.[0]?.value ?? 0),
    }));

    const realtimeUsers = Number(
      realtimeRes[0].rows?.[0]?.metricValues?.[0]?.value ?? 0
    );

    return NextResponse.json({
      days,
      realtimeUsers,
      summary,
      daily,
      pages,
      sources,
      devices,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Erro ao consultar Google Analytics.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
