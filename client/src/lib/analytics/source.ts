const SOURCE_KEY = "sl_source";
const UTM_KEY = "sl_utm";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,62}[a-z0-9]$|^[a-z0-9]$/;

export type SessionAttribution = {
  sourceSlug: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
};

function normalizeSlug(raw: string | null): string | null {
  if (!raw) return null;
  const slug = raw.trim().toLowerCase().slice(0, 64);
  if (!slug || !SLUG_RE.test(slug)) return null;
  return slug;
}

function cleanParam(raw: string | null, max: number): string | null {
  if (!raw) return null;
  const value = raw.trim().slice(0, max);
  return value || null;
}

function readStoredUtm(): Pick<SessionAttribution, "utmSource" | "utmMedium" | "utmCampaign"> {
  try {
    const raw = sessionStorage.getItem(UTM_KEY);
    if (!raw) return { utmSource: null, utmMedium: null, utmCampaign: null };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      utmSource: typeof parsed.utmSource === "string" ? parsed.utmSource : null,
      utmMedium: typeof parsed.utmMedium === "string" ? parsed.utmMedium : null,
      utmCampaign: typeof parsed.utmCampaign === "string" ? parsed.utmCampaign : null,
    };
  } catch {
    return { utmSource: null, utmMedium: null, utmCampaign: null };
  }
}

export function captureSourceFromUrl(): SessionAttribution {
  if (typeof window === "undefined") {
    return { sourceSlug: null, utmSource: null, utmMedium: null, utmCampaign: null };
  }

  const params = new URLSearchParams(window.location.search);
  const fromParam = normalizeSlug(params.get("from"));
  const utmSource = cleanParam(params.get("utm_source"), 120);
  const utmMedium = cleanParam(params.get("utm_medium"), 80);
  const utmCampaign = cleanParam(params.get("utm_campaign"), 120);

  if (fromParam) {
    try {
      sessionStorage.setItem(SOURCE_KEY, fromParam);
    } catch {
      // ignore
    }
    params.delete("from");
  }

  if (utmSource || utmMedium || utmCampaign) {
    try {
      sessionStorage.setItem(
        UTM_KEY,
        JSON.stringify({ utmSource, utmMedium, utmCampaign })
      );
    } catch {
      // ignore
    }
  }

  if (fromParam || utmSource || utmMedium || utmCampaign) {
    const nextSearch = params.toString();
    const nextUrl =
      window.location.pathname +
      window.location.hash +
      (nextSearch ? `?${nextSearch}` : "");
    window.history.replaceState({}, "", nextUrl || "/");
  }

  const storedUtm = readStoredUtm();
  let sourceSlug = fromParam;
  if (!sourceSlug) {
    try {
      sourceSlug = normalizeSlug(sessionStorage.getItem(SOURCE_KEY));
    } catch {
      sourceSlug = null;
    }
  }

  return {
    sourceSlug,
    utmSource: utmSource || storedUtm.utmSource,
    utmMedium: utmMedium || storedUtm.utmMedium,
    utmCampaign: utmCampaign || storedUtm.utmCampaign,
  };
}

export function getSessionSource(): string | null {
  try {
    return normalizeSlug(sessionStorage.getItem(SOURCE_KEY));
  } catch {
    return null;
  }
}
