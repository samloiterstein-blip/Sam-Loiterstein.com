import { useEffect, useState, type FormEvent } from "react";
import { trackEvent } from "@/lib/analytics";

type ChatMessage = { role: "user" | "assistant"; text: string };
type ChatSession = { id: string; messages: ChatMessage[] };

const HEADSHOT = "/images/hero-portrait.png";
const SESSION_KEY = "sam-bot-session";

function readSession(): ChatSession {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ChatSession;
      if (parsed?.id && Array.isArray(parsed.messages)) return parsed;
    }
  } catch {
    // A broken session starts clean.
  }
  const fresh = { id: crypto.randomUUID(), messages: [] };
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
  return fresh;
}

function writeSession(session: ChatSession) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

function MessageText({ text, mine }: { text: string; mine: boolean }) {
  const parts = text.split(/(https?:\/\/[^\s]+)/g);
  return (
    <>
      {parts.map((part, index) =>
        /^https?:\/\//.test(part) ? (
          <a
            key={`${part}-${index}`}
            href={part}
            target="_blank"
            rel="noreferrer"
            className={mine ? "underline" : "font-medium text-sage-800 underline underline-offset-2"}
          >
            {part}
          </a>
        ) : (
          <span key={`${part}-${index}`}>{part}</span>
        ),
      )}
    </>
  );
}

export function SiteChat() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [session, setSession] = useState<ChatSession>({ id: "", messages: [] });

  useEffect(() => {
    setSession(readSession());
  }, []);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || pending || !session.id) return;
    const history = session.messages;
    const withQuestion = { id: session.id, messages: [...history, { role: "user" as const, text: question }] };
    setDraft("");
    setSession(withQuestion);
    writeSession(withQuestion);
    setPending(true);
    trackEvent("chat", { action: "ask" });
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: question, sessionId: session.id, history }),
      });
      const data = (await response.json().catch(() => ({}))) as { ok?: boolean; answer?: string; error?: string };
      const text =
        data.ok && data.answer
          ? data.answer
          : data.error || "Sam-bot could not answer. Reach out to Sam directly.";
      trackEvent("chat", { action: data.ok && data.answer ? "answer" : "error" });
      const next = {
        id: session.id,
        messages: [...withQuestion.messages, { role: "assistant" as const, text }],
      };
      setSession(next);
      writeSession(next);
    } catch {
      trackEvent("chat", { action: "error" });
      const next = {
        id: session.id,
        messages: [
          ...withQuestion.messages,
          { role: "assistant" as const, text: "Sam-bot could not answer. Reach out to Sam directly." },
        ],
      };
      setSession(next);
      writeSession(next);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 z-40 flex w-[min(100%-2rem,24rem)] flex-col items-end gap-2">
      {open ? (
        <section
          aria-label="Sam-bot"
          className="w-full rounded-2xl border border-ink-200 bg-white p-4 shadow-soft"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <img
                src={HEADSHOT}
                alt=""
                width={32}
                height={32}
                className="h-8 w-8 rounded-full object-cover object-top"
              />
              <h2 className="text-sm font-medium text-ink-900">Sam-bot</h2>
            </div>
            <button
              type="button"
              className="text-sm text-ink-600 underline-offset-4 hover:underline"
              data-analytics="chat:close"
              onClick={() => {
                trackEvent("chat", { action: "close" });
                setOpen(false);
              }}
            >
              Close
            </button>
          </div>
          <div className="mt-3 flex max-h-96 flex-col gap-3 overflow-y-auto">
            {session.messages.map((message, index) => {
              const mine = message.role === "user";
              return (
                <div key={`${message.role}-${index}`} className={mine ? "flex justify-end" : "flex justify-start"}>
                  <div className={mine ? "max-w-[85%] text-right" : "max-w-[85%] text-left"}>
                    <p className="mb-1 text-[11px] font-medium text-ink-500">{mine ? "You" : "Sam-bot"}</p>
                    <p
                      className={
                        mine
                          ? "whitespace-pre-wrap rounded-2xl rounded-br-md bg-sage-800 px-3 py-2 text-left text-sm leading-relaxed text-cream"
                          : "whitespace-pre-wrap rounded-2xl rounded-bl-md bg-ink-100 px-3 py-2 text-sm leading-relaxed text-ink-800"
                      }
                    >
                      <MessageText text={message.text} mine={mine} />
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <form className="mt-3 flex gap-2" onSubmit={onSubmit}>
            <label className="sr-only" htmlFor="site-chat-question">
              Question
            </label>
            <input
              id="site-chat-question"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={1000}
              placeholder="Ask about the work, prices, or booking"
              className="min-w-0 flex-1 rounded-xl border border-ink-200 px-3 py-2 text-sm text-ink-900"
            />
            <button
              type="submit"
              disabled={pending}
              data-analytics="chat:ask"
              className="rounded-full bg-sage-700 px-3 py-2 text-sm font-medium text-cream disabled:opacity-60"
            >
              {pending ? "Asking" : "Ask"}
            </button>
          </form>
          <a
            href="/#contact"
            data-analytics="chat:contact"
            onClick={() => trackEvent("chat", { action: "contact" })}
            className="mt-3 inline-flex text-sm font-medium text-sage-800 underline-offset-4 hover:underline"
          >
            Reach out to Sam Directly
          </a>
        </section>
      ) : null}
      <button
        type="button"
        data-analytics="chat:open"
        onClick={() => {
          trackEvent("chat", { action: "open" });
          setOpen(true);
        }}
        className="inline-flex items-center gap-2 rounded-full bg-sage-800 py-1.5 pl-1.5 pr-4 text-sm font-medium text-cream shadow-soft"
      >
        <img
          src={HEADSHOT}
          alt=""
          width={32}
          height={32}
          className="h-8 w-8 rounded-full object-cover object-top"
        />
        Sam-bot
      </button>
    </div>
  );
}
