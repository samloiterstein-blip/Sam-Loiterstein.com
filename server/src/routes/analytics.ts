import { Router } from "express";
import {
  ingestCollect,
  ingestCrawlerHit,
  ingestReplay,
  isAllowedAnalyticsOrigin,
  parseCollectPayload,
  parseReplayPayload,
} from "../lib/analyticsIngest.js";
import { detectCrawler, shouldLogCrawlerPath } from "../lib/analyticsChannel.js";

const router = Router();

function checkOrigin(
  req: { headers: { origin?: string; [key: string]: unknown } },
  res: { status: (n: number) => { json: (b: unknown) => void } },
  next: () => void
) {
  const origin = req.headers.origin as string | undefined;
  if (!isAllowedAnalyticsOrigin(origin)) {
    res.status(403).json({ ok: false, error: "Origin not allowed" });
    return;
  }
  next();
}

function headerString(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  return null;
}

router.post("/collect", checkOrigin, async (req, res) => {
  const payload = parseCollectPayload(req.body);
  if (!payload) {
    res.status(400).json({ ok: false, error: "Invalid payload" });
    return;
  }

  const geo = {
    country: headerString(req.headers["x-vercel-ip-country"]),
    region: headerString(req.headers["x-vercel-ip-country-region"]),
    city: headerString(req.headers["x-vercel-ip-city"]),
  };

  const result = await ingestCollect(payload, geo);
  if (!result.ok) {
    const status = result.error.includes("not configured") ? 503 : 500;
    res.status(status).json({ ok: false, error: result.error });
    return;
  }

  res.status(204).end();
});

router.post("/crawler", async (req, res) => {
  const ua =
    (typeof req.body?.ua === "string" && req.body.ua) ||
    headerString(req.headers["user-agent"]) ||
    "";
  const path = typeof req.body?.path === "string" ? req.body.path : "/";
  const bot = detectCrawler(ua);
  if (!bot || !shouldLogCrawlerPath(path)) {
    res.status(204).end();
    return;
  }
  const result = await ingestCrawlerHit({ bot, path, ua });
  if (!result.ok) {
    const status = result.error.includes("not configured") ? 503 : 500;
    res.status(status).json({ ok: false, error: result.error });
    return;
  }
  res.status(204).end();
});

router.post("/replay", checkOrigin, async (req, res) => {
  const payload = parseReplayPayload(req.body);
  if (!payload) {
    res.status(400).json({ ok: false, error: "Invalid payload" });
    return;
  }

  const result = await ingestReplay(payload);
  if (!result.ok) {
    const status =
      result.status ??
      (result.error.includes("not configured") ? 503 : 500);
    res.status(status).json({ ok: false, error: result.error });
    return;
  }

  res.status(204).end();
});

export default router;
