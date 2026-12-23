const AI_HOST =
  /(chatgpt\.com|chat\.openai\.com|openai\.com|perplexity\.ai|claude\.ai|anthropic\.com|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|grok\.x\.ai|x\.ai|grok\.com|chat\.deepseek\.com|deepseek\.com|you\.com|meta\.ai|poe\.com|character\.ai)/i;

const SEARCH_HOST =
  /(^|\.)google\.|bing\.com|duckduckgo\.com|yahoo\.com|baidu\.com|yandex\.|ecosia\.org|search\.brave\.com/i;

const SOCIAL_HOST =
  /linkedin\.com|lnkd\.in|twitter\.com|(^|\.)x\.com|t\.co|facebook\.com|instagram\.com|reddit\.com|youtube\.com|tiktok\.com/i;

const EMAIL_HOST = /mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com/i;

export function analyticsHost(referrer: string | null | undefined): string | null {
  if (!referrer || !referrer.trim()) return null;
  try {
    return new URL(referrer).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    const match = referrer.match(/https?:\/\/([^/]+)/i);
    return match ? match[1].replace(/^www\./i, "").toLowerCase() : referrer.slice(0, 80).toLowerCase();
  }
}

export function classifyChannel(input: {
  referrer?: string | null;
  sourceSlug?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
}): { channel: string; source: string } {
  const host = analyticsHost(input.referrer);
  const medium = (input.utmMedium || "").trim().toLowerCase();
  const utmSource = (input.utmSource || "").trim().toLowerCase();
  const slug = (input.sourceSlug || "").trim().toLowerCase();

  if (slug) return { channel: "Campaign", source: slug };
  if (["email", "e-mail", "newsletter"].includes(medium) || ["email", "newsletter"].includes(utmSource)) {
    return { channel: "Email", source: utmSource || "email" };
  }
  if (["cpc", "ppc", "paid", "paid_social", "display"].includes(medium)) {
    return { channel: "Campaign", source: utmSource || medium };
  }
  if (!host) {
    if (utmSource) return { channel: "Campaign", source: utmSource };
    return { channel: "Direct", source: "direct" };
  }
  if (AI_HOST.test(host)) return { channel: "AI Assistant", source: assistantName(host) };
  if (SEARCH_HOST.test(host) && !/gemini\.google\.com/.test(host)) {
    return { channel: "Organic Search", source: searchName(host) };
  }
  if (SOCIAL_HOST.test(host)) return { channel: "Organic Social", source: host };
  if (EMAIL_HOST.test(host)) return { channel: "Email", source: host };
  return { channel: "Referral", source: host };
}

function assistantName(host: string): string {
  if (/chatgpt\.com|openai\.com/.test(host)) return "ChatGPT";
  if (/perplexity\.ai/.test(host)) return "Perplexity";
  if (/claude\.ai|anthropic\.com/.test(host)) return "Claude";
  if (/gemini\.google\.com|bard\.google\.com/.test(host)) return "Gemini";
  if (/copilot\.microsoft\.com/.test(host)) return "Copilot";
  if (/grok|x\.ai/.test(host)) return "Grok";
  if (/deepseek\.com/.test(host)) return "DeepSeek";
  if (/you\.com/.test(host)) return "You.com";
  if (/meta\.ai/.test(host)) return "Meta AI";
  return host;
}

function searchName(host: string): string {
  if (/(^|\.)google\./.test(host)) return "Google";
  if (/bing\.com/.test(host)) return "Bing";
  if (/duckduckgo\.com/.test(host)) return "DuckDuckGo";
  return host;
}

const CRAWLER_PATTERNS: Array<{ bot: string; re: RegExp }> = [
  { bot: "GPTBot", re: /GPTBot/i },
  { bot: "ChatGPT-User", re: /ChatGPT-User/i },
  { bot: "OAI-SearchBot", re: /OAI-SearchBot/i },
  { bot: "ClaudeBot", re: /ClaudeBot|anthropic-ai|Claude-Web/i },
  { bot: "PerplexityBot", re: /PerplexityBot/i },
  { bot: "Google-Extended", re: /Google-Extended/i },
  { bot: "Googlebot", re: /Googlebot/i },
  { bot: "Bingbot", re: /bingbot/i },
  { bot: "Applebot-Extended", re: /Applebot-Extended/i },
  { bot: "Bytespider", re: /Bytespider/i },
  { bot: "CCBot", re: /CCBot/i },
  { bot: "meta-externalagent", re: /meta-externalagent|FacebookBot/i },
];

export function detectCrawler(ua: string | null | undefined): string | null {
  if (!ua) return null;
  for (const item of CRAWLER_PATTERNS) {
    if (item.re.test(ua)) return item.bot;
  }
  return null;
}

export function shouldLogCrawlerPath(path: string): boolean {
  if (!path) return false;
  if (path.startsWith("/api/")) return false;
  if (/\.(js|css|png|jpe?g|svg|webp|ico|woff2?|map)$/i.test(path)) return false;
  return true;
}
