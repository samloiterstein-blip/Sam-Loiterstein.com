import { detectCrawler, shouldLogCrawlerPath } from "./api/_lib/analyticsChannel";

export const config = {
  matcher: ["/((?!api/|_next/|assets/).*)"],
};

export default async function middleware(request: Request) {
  const ua = request.headers.get("user-agent") || "";
  const url = new URL(request.url);
  const bot = detectCrawler(ua);
  if (bot && shouldLogCrawlerPath(url.pathname)) {
    const origin = url.origin;
    try {
      await Promise.race([
        fetch(`${origin}/api/analytics/crawler`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: url.pathname, ua }),
        }),
        new Promise((resolve) => setTimeout(resolve, 800)),
      ]);
    } catch {
      // Crawler logging should never block the response.
    }
  }
}
