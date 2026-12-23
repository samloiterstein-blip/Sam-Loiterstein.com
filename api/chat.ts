import type { VercelRequest, VercelResponse } from "@vercel/node";
import { answerSiteQuestion, chatRateLimited } from "./_lib/siteChat.js";

function clientIp(req: VercelRequest): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed." });
  }
  if (chatRateLimited(clientIp(req))) {
    return res.status(429).json({ ok: false, error: "Too many questions. Try again in a minute." });
  }

  const message = typeof req.body?.message === "string" ? req.body.message : "";
  const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : "";
  try {
    const result = await answerSiteQuestion(message, sessionId, req.body?.history);
    if (!result.ok) return res.status(result.status).json({ ok: false, error: result.error });
    return res.json({ ok: true, answer: result.answer });
  } catch {
    return res.status(502).json({
      ok: false,
      error: "Chat could not answer right now. Reach out to Sam Directly at https://sam-loiterstein.com/#contact.",
    });
  }
}
