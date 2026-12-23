import { Router } from "express";
import { answerSiteQuestion } from "../lib/siteChat.js";

const router = Router();

router.post("/", async (req, res) => {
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
});

export default router;
