import type { VercelRequest, VercelResponse } from "@vercel/node";
import { detectCrawler, shouldLogCrawlerPath } from "../_lib/analyticsChannel.js";
import { ingestCrawlerHit } from "../_lib/analyticsStore.js";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    res.status(405).json({ ok: false, error: "Method not allowed" });
    return;
  }

  const ua =
    (typeof req.body?.ua === "string" && req.body.ua) ||
    (typeof req.headers["user-agent"] === "string" ? req.headers["user-agent"] : "");
  const path = typeof req.body?.path === "string" ? req.body.path : "/";
  const bot = detectCrawler(ua);
  if (!bot || !shouldLogCrawlerPath(path)) {
    res.status(204).end();
    return;
  }

  const result = await ingestCrawlerHit({ bot, path, ua });
  if (!result.ok) {
    res.status(result.error.includes("not configured") ? 503 : 500).json({ ok: false, error: result.error });
    return;
  }
  res.status(204).end();
}
