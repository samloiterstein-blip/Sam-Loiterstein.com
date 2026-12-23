import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { SECTION_ORDER, clickGroup, formatMs, labelClick, labelPage, labelSection } from "@/lib/labels";
import { DailySection } from "@/components/DailySection";
import { LocationMap } from "@/components/LocationMap";
import { TrackingLinksPanel } from "@/components/TrackingLinksPanel";
import { DataTable, RankedList, Stat } from "@/components/Widgets";

type NamedCount = { name: string; count: number };
type DayRow = { day: string; sessions: number; visitors: number };
type SourceStat = { name: string; slug: string; count: number };
type ChannelRow = { name: string; sessions: number; engaged: number; conversions: number };
type PageRow = { path: string; views: number; avg_ms: number; exits: number; exit_rate: number };
type SectionRow = { name: string; count: number; avg_ms?: number };
type ChatStats = {
  opens: number;
  closes: number;
  asks: number;
  answers: number;
  errors: number;
  contacts: number;
};

type DashboardData = {
  range?: string;
  visitors: number;
  sessions: number;
  pageviews: number;
  repeat_visitors: number;
  new_visitors: number;
  returning_visitors?: number;
  avg_engagement_ms?: number;
  engaged_sessions?: number;
  bounce_sessions?: number;
  conversions?: number;
  chat_opens?: number;
  chat_asks?: number;
  sections: SectionRow[];
  top_clicks: NamedCount[];
  countries: NamedCount[];
  cities: NamedCount[];
  referrers: NamedCount[];
  devices: NamedCount[];
  browsers?: NamedCount[];
  daily: DayRow[];
  sources?: SourceStat[];
  channels?: ChannelRow[];
  source_medium?: NamedCount[];
  campaigns?: NamedCount[];
  pages?: PageRow[];
  seo_sessions?: number;
  seo_engines?: NamedCount[];
  seo_landings?: NamedCount[];
  aio_sessions?: number;
  aio_assistants?: NamedCount[];
  aio_landings?: NamedCount[];
  aio_crawlers?: NamedCount[];
  aio_crawler_urls?: NamedCount[];
  scroll_depth?: NamedCount[];
  paths?: NamedCount[];
  chat?: ChatStats;
  story_clicks?: NamedCount[];
  case_clicks?: NamedCount[];
};

type Preset = "7" | "30" | "90" | "all" | "custom";
type View =
  | "overview"
  | "acquisition"
  | "seo"
  | "aio"
  | "content"
  | "behavior"
  | "actions"
  | "audience";

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

function daysAgoUtc(n: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

function collapsePages(pages: PageRow[] | undefined): PageRow[] {
  const grouped = new Map<string, PageRow>();
  for (const page of pages || []) {
    const path = page.path.split("#")[0] || "/";
    const prev = grouped.get(path);
    if (!prev) {
      grouped.set(path, { ...page, path });
      continue;
    }
    const views = prev.views + page.views;
    const exits = prev.exits + page.exits;
    grouped.set(path, {
      path,
      views,
      exits,
      avg_ms: views ? Math.round((prev.avg_ms * prev.views + page.avg_ms * page.views) / views) : 0,
      exit_rate: views ? Math.round((exits / views) * 100) : 0,
    });
  }
  return [...grouped.values()].sort((a, b) => b.views - a.views);
}

function pageRows(pages: PageRow[] | undefined, filter?: (path: string) => boolean) {
  return collapsePages(pages)
    .filter((page) => (filter ? filter(page.path) : true))
    .map((page) => [
      labelPage(page.path),
      page.views,
      formatMs(page.avg_ms),
      `${page.exit_rate || 0}%`,
    ]);
}

export function Dashboard({ onLogout }: { onLogout: () => void }) {
  const [view, setView] = useState<View>("overview");
  const [preset, setPreset] = useState<Preset>("30");
  const [customFrom, setCustomFrom] = useState(daysAgoUtc(29));
  const [customTo, setCustomTo] = useState(todayUtc());
  const [appliedCustom, setAppliedCustom] = useState({
    from: daysAgoUtc(29),
    to: todayUtc(),
  });
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const query = useMemo(() => {
    if (preset === "custom") {
      return `range=custom&from=${encodeURIComponent(appliedCustom.from)}&to=${encodeURIComponent(appliedCustom.to)}`;
    }
    if (preset === "all") return "range=all";
    return `range=${preset}`;
  }, [preset, appliedCustom]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    void api<DashboardData & { ok: boolean }>(`/api/dashboard?${query}`)
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [query]);

  const presets: { id: Preset; label: string }[] = [
    { id: "7", label: "7 days" },
    { id: "30", label: "30 days" },
    { id: "90", label: "90 days" },
    { id: "all", label: "All time" },
    { id: "custom", label: "Custom" },
  ];

  const views: { id: View; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "acquisition", label: "Acquisition" },
    { id: "seo", label: "SEO" },
    { id: "aio", label: "AIO" },
    { id: "content", label: "Content" },
    { id: "behavior", label: "Behavior" },
    { id: "actions", label: "Actions" },
    { id: "audience", label: "Audience" },
  ];

  const clicks = (data?.top_clicks || []).map((c) => ({
    ...c,
    name: labelClick(c.name),
  }));

  const groupedClicks = useMemo(() => {
    const groups = new Map<string, NamedCount[]>();
    for (const click of data?.top_clicks || []) {
      const group = clickGroup(click.name);
      const list = groups.get(group) || [];
      list.push({ name: labelClick(click.name), count: click.count });
      groups.set(group, list);
    }
    return [...groups.entries()];
  }, [data]);

  const topChannel = data?.channels?.[0]?.name || "No channel yet";
  const pages = collapsePages(data?.pages);
  const topPage = pages[0] ? labelPage(pages[0].path) : "No pages yet";
  const topCase =
    pages.find((page) => page.path.includes("/case-studies/"))?.path ||
    data?.case_clicks?.[0]?.name ||
    "No case study yet";
  const sessions = data?.sessions ?? 0;
  const engaged = data?.engaged_sessions ?? 0;
  const bounced = data?.bounce_sessions ?? Math.max(0, sessions - engaged);
  const bounceRate = sessions ? Math.round((bounced / sessions) * 100) : 0;
  const conversionRate = sessions ? Math.round(((data?.conversions ?? 0) / sessions) * 1000) / 10 : 0;
  const orderedSections = [...(data?.sections || [])].sort((a, b) => {
    const ai = SECTION_ORDER.indexOf(a.name as (typeof SECTION_ORDER)[number]);
    const bi = SECTION_ORDER.indexOf(b.name as (typeof SECTION_ORDER)[number]);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top_left,rgba(116,153,125,0.14),transparent_45%),linear-gradient(180deg,#f8f7f2,#eef1ee)]">
      <header className="border-b border-ink-200/70 bg-cream/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="font-display text-2xl text-ink-900">Analytics</h1>
            <p className="text-sm text-ink-500">sam-loiterstein.com</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="border border-ink-200 px-3 py-1.5 text-sm text-ink-700 hover:border-sage-500"
          >
            Sign out
          </button>
        </div>

        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-6 pb-4">
          <div className="flex flex-wrap gap-1">
            {presets.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-3 py-1.5 text-sm transition ${
                  preset === p.id
                    ? "bg-sage-700 text-cream"
                    : "border border-ink-200 text-ink-700 hover:border-sage-500"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {preset === "custom" && (
          <div className="mx-auto flex max-w-7xl flex-wrap items-end gap-3 px-6 pb-4">
            <label className="text-xs uppercase tracking-[0.14em] text-ink-500">
              From
              <input
                type="date"
                value={customFrom}
                max={customTo}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="mt-1 block border border-ink-200 bg-white px-3 py-1.5 text-sm text-ink-800"
              />
            </label>
            <label className="text-xs uppercase tracking-[0.14em] text-ink-500">
              To
              <input
                type="date"
                value={customTo}
                min={customFrom}
                max={todayUtc()}
                onChange={(e) => setCustomTo(e.target.value)}
                className="mt-1 block border border-ink-200 bg-white px-3 py-1.5 text-sm text-ink-800"
              />
            </label>
            <button
              type="button"
              onClick={() => setAppliedCustom({ from: customFrom, to: customTo })}
              className="bg-sage-700 px-4 py-1.5 text-sm text-cream hover:bg-sage-800"
            >
              Apply range
            </button>
          </div>
        )}
      </header>

      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8 lg:flex-row">
        <nav className="flex shrink-0 flex-row flex-wrap gap-1 lg:w-44 lg:flex-col">
          {views.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setView(tab.id)}
              className={`px-3 py-1.5 text-left text-sm transition ${
                view === tab.id
                  ? "bg-ink-900 text-cream"
                  : "border border-ink-200 text-ink-700 hover:border-sage-500"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

      <main className="min-w-0 flex-1 space-y-6">
        {error && (
          <p className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
            {error.toLowerCase().includes("analytics_dashboard") ||
            error.toLowerCase().includes("crawler_hits") ||
            error.toLowerCase().includes("function") ||
            error.toLowerCase().includes("could not find") ? (
              <span className="mt-1 block text-red-700">
                Run the latest SQL migration in Supabase (analytics dashboard v4), then refresh.
              </span>
            ) : null}
          </p>
        )}

        {loading && <p className="text-sm text-ink-500">Loading…</p>}

        {!loading && data && view === "overview" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Visitors" value={data.visitors ?? 0} />
              <Stat label="First-time visitors" value={data.new_visitors ?? 0} />
              <Stat label="Returning visitors" value={data.returning_visitors ?? data.repeat_visitors ?? 0} />
              <Stat label="Sessions" value={data.sessions ?? 0} />
              <Stat label="Pageviews" value={data.pageviews ?? 0} />
              <Stat label="Avg engagement" value={formatMs(data.avg_engagement_ms ?? 0)} />
              <Stat label="Engaged sessions" value={engaged} />
              <Stat label="Bounce rate" value={`${bounceRate}%`} />
              <Stat label="Conversions" value={data.conversions ?? 0} />
              <Stat label="Conversion rate" value={`${conversionRate}%`} />
            </div>
            <DailySection
              days={data.daily || []}
              from={
                preset === "custom"
                  ? appliedCustom.from
                  : preset === "all"
                    ? data.daily?.[0]?.day || todayUtc()
                    : daysAgoUtc(Number(preset) - 1)
              }
              to={preset === "custom" ? appliedCustom.to : todayUtc()}
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <RankedList title="Channels" items={(data.channels || []).map((c) => ({ name: c.name, count: c.sessions }))} />
              <RankedList title="Top pages" items={pages.map((p) => ({ name: labelPage(p.path), count: p.views }))} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat label="Top channel" value={topChannel} />
              <Stat label="Top page" value={topPage} />
              <Stat label="Top case study" value={labelPage(String(topCase))} />
              <Stat label="Chat questions" value={data.chat_asks ?? data.chat?.asks ?? 0} />
            </div>
          </>
        )}

        {!loading && data && view === "acquisition" && (
          <>
            <DataTable
              title="Channels"
              columns={["Channel", "Sessions", "Engaged", "Conversions"]}
              rows={(data.channels || []).map((row) => [row.name, row.sessions, row.engaged, row.conversions])}
              empty="No channel data yet."
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <RankedList title="Source / medium" items={data.source_medium || []} />
              <RankedList title="Campaigns and tracking links" items={data.campaigns || []} />
            </div>
            <TrackingLinksPanel stats={data.sources || []} />
          </>
        )}

        {!loading && data && view === "seo" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Stat label="Organic search sessions" value={data.seo_sessions ?? 0} />
              <Stat label="Search engines" value={(data.seo_engines || []).length} />
            </div>
            <p className="text-sm text-ink-500">
              Search keywords are not available from first-party referrers. This report uses search engines and landing pages.
            </p>
            <div className="grid gap-4 lg:grid-cols-2">
              <RankedList title="Search engines" items={data.seo_engines || []} empty="No organic search visits yet." />
              <RankedList
                title="Landing pages from search"
                items={(data.seo_landings || []).map((item) => ({ ...item, name: labelPage(item.name) }))}
                empty="No search landings yet."
              />
            </div>
            <DataTable
              title="Pages entered from the site"
              columns={["Page", "Views", "Avg time", "Exit rate"]}
              rows={pageRows(data.pages, (path) => path.includes(".html") || path === "/" || path.startsWith("/#"))}
            />
          </>
        )}

        {!loading && data && view === "aio" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Stat label="AI assistant sessions" value={data.aio_sessions ?? 0} />
              <Stat label="Crawler hits" value={(data.aio_crawlers || []).reduce((sum, row) => sum + row.count, 0)} />
            </div>
            <p className="text-sm text-ink-500">
              Human visits from ChatGPT, Perplexity, Claude, Gemini, Copilot, and similar assistants. Google AI Overviews stay in Organic Search. Crawler hits are logged separately because bots do not run JavaScript.
            </p>
            <div className="grid gap-4 lg:grid-cols-2">
              <RankedList title="Assistants" items={data.aio_assistants || []} empty="No AI assistant referrals yet." />
              <RankedList
                title="Landing pages from AI"
                items={(data.aio_landings || []).map((item) => ({ ...item, name: labelPage(item.name) }))}
              />
              <RankedList title="Crawlers" items={data.aio_crawlers || []} empty="No crawler hits logged yet." />
              <RankedList
                title="Crawler URLs"
                items={(data.aio_crawler_urls || []).map((item) => ({ ...item, name: labelPage(item.name) }))}
              />
            </div>
          </>
        )}

        {!loading && data && view === "content" && (
          <>
            <DataTable
              title="All pages"
              columns={["Page", "Views", "Avg time", "Exit rate"]}
              rows={pageRows(data.pages)}
            />
            <DataTable
              title="Case studies"
              columns={["Page", "Views", "Avg time", "Exit rate"]}
              rows={pageRows(data.pages, (path) => path.includes("/case-studies/"))}
              empty="No case study views yet."
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <RankedList
                title="Case study clicks from the site"
                items={(data.case_clicks || []).map((item) => ({ ...item, name: labelClick(item.name) }))}
              />
              <RankedList
                title="Stories: writing and press"
                items={(data.story_clicks || []).map((item) => ({ ...item, name: labelClick(item.name) }))}
              />
            </div>
            <DataTable
              title="Buyer pages"
              columns={["Page", "Views", "Avg time", "Exit rate"]}
              rows={pageRows(
                data.pages,
                (path) =>
                  path.includes("custom-software") ||
                  path.includes("ai-for-startups") ||
                  path.includes("hubspot-crm") ||
                  path.includes("fractional-product") ||
                  path.includes("software-for-associations")
              )}
              empty="No buyer page views yet."
            />
          </>
        )}

        {!loading && data && view === "behavior" && (
          <>
            <DataTable
              title="Homepage sections"
              columns={["Section", "Reached", "Reach rate", "Avg time"]}
              rows={orderedSections.map((section) => [
                labelSection(section.name),
                section.count,
                sessions ? `${Math.min(100, Math.round((section.count / sessions) * 100))}%` : "0%",
                formatMs(section.avg_ms || 0),
              ])}
              empty="No section views yet."
            />
            <div className="grid gap-4 lg:grid-cols-2">
              <RankedList title="Scroll depth" items={data.scroll_depth || []} empty="No scroll depth yet." />
              <RankedList title="Common paths" items={data.paths || []} empty="No paths yet." />
            </div>
          </>
        )}

        {!loading && data && view === "actions" && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Stat label="Chat opens" value={data.chat?.opens ?? 0} />
              <Stat label="Questions asked" value={data.chat?.asks ?? 0} />
              <Stat label="Answers" value={data.chat?.answers ?? 0} />
              <Stat label="Chat errors" value={data.chat?.errors ?? 0} />
              <Stat label="Contact from chat" value={data.chat?.contacts ?? 0} />
              <Stat label="Conversions" value={data.conversions ?? 0} />
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              {groupedClicks.map(([group, items]) => (
                <RankedList key={group} title={group} items={items} />
              ))}
            </div>
            <RankedList title="All buttons and links" items={clicks} empty="No clicks yet." />
            <DataTable
              title="Conversions by channel"
              columns={["Channel", "Sessions", "Conversions", "Rate"]}
              rows={(data.channels || []).map((row) => [
                row.name,
                row.sessions,
                row.conversions,
                row.sessions ? `${Math.round((row.conversions / row.sessions) * 1000) / 10}%` : "0%",
              ])}
            />
          </>
        )}

        {!loading && data && view === "audience" && (
          <>
            <LocationMap countries={data.countries || []} cities={data.cities || []} />
            <div className="grid gap-4 lg:grid-cols-2">
              <RankedList title="Devices" items={data.devices || []} />
              <RankedList title="Browsers" items={data.browsers || []} />
            </div>
          </>
        )}
      </main>
      </div>
    </div>
  );
}
