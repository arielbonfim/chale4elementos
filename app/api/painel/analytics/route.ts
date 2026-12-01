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

    const [
      summaryRes,
      dailyRes,
      pagesRes,
      sourcesRes,
      devicesRes,
      citiesRes,
      eventsRes,
      realtimeRes,
      realtimeMinutesRes,
      realtimeEventsRes,
      realtimePagesRes,
      realtimeCitiesRes,
    ] = await Promise.all([
      client.runReport({
        property,
        dateRanges: [dateRange],
        metrics: [
          { name: "activeUsers" },
          { name: "newUsers" },
          { name: "screenPageViews" },
          { name: "sessions" },
          { name: "eventCount" },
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
        dimensionFilter: {
          notExpression: {
            filter: {
              fieldName: "pagePath",
              stringFilter: { matchType: "BEGINS_WITH", value: "/painel" },
            },
          },
        },
        metrics: [
          { name: "screenPageViews" },
          { name: "activeUsers" },
          { name: "userEngagementDuration" },
        ],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 10,
      }),
      client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "sessionSource" }],
        metrics: [{ name: "sessions" }, { name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 10,
      }),
      client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "deviceCategory" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      }),
      client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "city" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        limit: 10,
      }),
      client.runReport({
        property,
        dateRanges: [dateRange],
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "eventCount" }],
        orderBys: [{ metric: { metricName: "eventCount" }, desc: true }],
        limit: 25,
      }),
      client
        .runRealtimeReport({
          property,
          metrics: [{ name: "activeUsers" }],
        })
        .catch(() => [{ rows: [] }]),
      client
        .runRealtimeReport({
          property,
          dimensions: [{ name: "minutesAgo" }],
          metrics: [{ name: "activeUsers" }],
        })
        .catch(() => [{ rows: [] }]),
      client
        .runRealtimeReport({
          property,
          dimensions: [{ name: "eventName" }],
          metrics: [{ name: "eventCount" }],
          limit: 10,
        })
        .catch(() => [{ rows: [] }]),
      client
        .runRealtimeReport({
          property,
          dimensions: [{ name: "unifiedScreenName" }],
          metrics: [{ name: "screenPageViews" }],
          limit: 10,
        })
        .catch(() => [{ rows: [] }]),
      client
        .runRealtimeReport({
          property,
          dimensions: [{ name: "city" }],
          metrics: [{ name: "activeUsers" }],
          limit: 10,
        })
        .catch(() => [{ rows: [] }]),
    ]);

    const summaryRow = summaryRes[0].rows?.[0]?.metricValues ?? [];
    const summary = {
      activeUsers: Number(summaryRow[0]?.value ?? 0),
      newUsers: Number(summaryRow[1]?.value ?? 0),
      pageViews: Number(summaryRow[2]?.value ?? 0),
      sessions: Number(summaryRow[3]?.value ?? 0),
      eventCount: Number(summaryRow[4]?.value ?? 0),
      avgSessionDuration: Number(summaryRow[5]?.value ?? 0),
      bounceRate: Number(summaryRow[6]?.value ?? 0),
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

    const pages = (pagesRes[0].rows ?? []).map((row) => {
      const views = Number(row.metricValues?.[0]?.value ?? 0);
      const users = Number(row.metricValues?.[1]?.value ?? 0);
      const engagement = Number(row.metricValues?.[2]?.value ?? 0);
      return {
        path: row.dimensionValues?.[0]?.value ?? "/",
        views,
        users,
        avgTime: users > 0 ? engagement / users : 0,
      };
    });

    const sources = (sourcesRes[0].rows ?? []).map((row) => ({
      source: row.dimensionValues?.[0]?.value || "(direto)",
      sessions: Number(row.metricValues?.[0]?.value ?? 0),
      users: Number(row.metricValues?.[1]?.value ?? 0),
    }));

    const devices = (devicesRes[0].rows ?? []).map((row) => ({
      device: row.dimensionValues?.[0]?.value ?? "outro",
      users: Number(row.metricValues?.[0]?.value ?? 0),
    }));

    const cities = (citiesRes[0].rows ?? []).map((row) => ({
      city: row.dimensionValues?.[0]?.value || "(não definida)",
      users: Number(row.metricValues?.[0]?.value ?? 0),
    }));

    const allEvents = (eventsRes[0].rows ?? []).map((row) => ({
      name: row.dimensionValues?.[0]?.value ?? "",
      count: Number(row.metricValues?.[0]?.value ?? 0),
    }));

    const sections = allEvents
      .filter((e) => e.name.startsWith("secao_"))
      .map((e) => ({
        name: e.name
          .replace(/^secao_/, "")
          .replace(/_/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase()),
        views: e.count,
      }));

    const events = allEvents
      .filter((e) => !e.name.startsWith("secao_"))
      .slice(0, 10);

    const realtimeUsers = Number(
      realtimeRes[0].rows?.[0]?.metricValues?.[0]?.value ?? 0
    );

    const minuteMap = new Map<number, number>();
    for (const row of realtimeMinutesRes[0].rows ?? []) {
      const m = Number(row.dimensionValues?.[0]?.value ?? 0);
      minuteMap.set(m, Number(row.metricValues?.[0]?.value ?? 0));
    }
    const realtimeMinutes = Array.from({ length: 30 }, (_, i) => {
      const minsAgo = 29 - i;
      return {
        label: minsAgo === 0 ? "agora" : `-${minsAgo}m`,
        users: minuteMap.get(minsAgo) ?? 0,
      };
    });

    const realtimeEvents = (realtimeEventsRes[0].rows ?? []).map((row) => ({
      name: row.dimensionValues?.[0]?.value ?? "",
      count: Number(row.metricValues?.[0]?.value ?? 0),
    }));

    const realtimePages = (realtimePagesRes[0].rows ?? []).map((row) => ({
      title: row.dimensionValues?.[0]?.value ?? "/",
      views: Number(row.metricValues?.[0]?.value ?? 0),
    }));

    const realtimeCities = (realtimeCitiesRes[0].rows ?? []).map((row) => ({
      city: row.dimensionValues?.[0]?.value || "(não definida)",
      users: Number(row.metricValues?.[0]?.value ?? 0),
    }));

    return NextResponse.json({
      days,
      realtimeUsers,
      realtime: {
        activeUsers: realtimeUsers,
        minutes: realtimeMinutes,
        events: realtimeEvents,
        pages: realtimePages,
        cities: realtimeCities,
      },
      summary,
      daily,
      pages,
      sections,
      sources,
      devices,
      cities,
      events,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Erro ao consultar Google Analytics.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
