export const SECTION_LABELS: Record<string, string> = {
  top: "Hero",
  background: "About",
  "practice-bridge": "Past Work intro",
  offer: "Past Work",
  approach: "Engagements",
  press: "Press",
  contact: "Contact",
  work: "Systems (legacy)",
  writing: "Writing (legacy)",
  media: "Press (legacy)",
  engagements: "Engagements (legacy)",
};

export const PAGE_LABELS: Record<string, string> = {
  "/": "Homepage",
  "/case-studies/jambase-revenue-system.html": "JamBase Revenue System",
  "/case-studies/nacs-foundation-partner-map.html": "NACS Foundation partner map",
  "/case-studies/enterprise-linkedin-voice-analytics.html": "Enterprise LinkedIn voice",
  "/case-studies/indiagrowthcorp-revops-analytics.html": "IndiaGrowthCorp RevOps",
  "/case-studies/genre-intelligence-engine.html": "Genre Intelligence Engine",
  "/case-studies/sustainable-ai-data-centers-research.html": "Sustainable AI data centers",
  "/case-studies/sdr-automation-application.html": "SDR automation application",
  "/custom-software-for-growing-organizations.html": "Custom software for growing organizations",
  "/ai-for-startups-and-smbs.html": "AI workflows for startups and SMBs",
  "/hubspot-crm-integrations.html": "HubSpot CRM integrations",
  "/fractional-product-leadership.html": "Fractional product leadership",
  "/software-for-associations-and-nonprofits.html": "Software for associations and nonprofits",
  "/llms.txt": "llms.txt",
  "/llms-full.txt": "llms-full.txt",
  "/llm.txt": "llm.txt",
};

export function labelSection(name: string) {
  return SECTION_LABELS[name] || name;
}

export function labelPage(path: string) {
  const clean = path.split("#")[0] || path;
  return PAGE_LABELS[clean] || path;
}

export function labelClick(name: string) {
  return name
    .replace(/^cta:/, "CTA · ")
    .replace(/^nav:/, "Nav · ")
    .replace(/^nav-mobile:/, "Mobile nav · ")
    .replace(/^contact:/, "Contact · ")
    .replace(/^chat:/, "Chat · ")
    .replace(/^work:/, "Work · ")
    .replace(/^case:/, "Case · ")
    .replace(/^writing:/, "Writing · ")
    .replace(/^press:/, "Press · ")
    .replace(/^offer:/, "Past Work · ")
    .replace(/^background:/, "About · ")
    .replace(/^footer:/, "Footer · ")
    .replace(/^logo:/, "Logo · ")
    .replace(/^buyer:/, "Buyer page · ")
    .replace(/^outbound:/, "Outbound · ")
    .replace(/^approach:/, "Engagements · ")
    .replace(/^demo:/, "Demo · ")
    .replace(/^form:/, "Form · ")
    .replace(/^link:/, "Link · ")
    .replace(/^button:/, "Button · ");
}

export function formatMs(ms: number) {
  if (!ms || ms < 1000) return `${Math.max(0, Math.round(ms || 0))} ms`;
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}m ${rest}s`;
}

export const SECTION_ORDER = [
  "top",
  "background",
  "practice-bridge",
  "offer",
  "approach",
  "press",
  "contact",
] as const;

export function clickGroup(name: string) {
  if (name.startsWith("nav")) return "Nav";
  if (name.startsWith("cta:hero")) return "Hero";
  if (name.startsWith("offer:") || name.startsWith("case:") || name.startsWith("work:") || name.startsWith("cta:work") || name.startsWith("cta:offer")) return "Past Work";
  if (name.startsWith("cta:engagement") || name.startsWith("approach:") || name.startsWith("cta:approach")) return "Engagements";
  if (name.startsWith("writing:") || name.startsWith("press:") || name.startsWith("cta:writing")) return "Press";
  if (name.startsWith("contact:") || name.startsWith("form:") || name.startsWith("cta:contact")) return "Contact";
  if (name.startsWith("chat:")) return "Chat";
  if (name.startsWith("footer:") || name.startsWith("logo:")) return "Footer and logos";
  if (name.startsWith("cta:") || name.startsWith("background:")) return "Hero";
  return "Other";
}
