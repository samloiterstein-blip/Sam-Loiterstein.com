/**
 * SEO metadata for the personal site.
 * Keep titles and descriptions in sync with public/llms.txt and index.html.
 */

export const SITE_ORIGIN = "https://sam-loiterstein.com" as const;

export const seo = {
  title: "Sam Loiterstein | Fractional CPO, custom software, HubSpot RevOps, GTM, Washington DC",
  description:
    "Sam Loiterstein provides fractional product leadership, custom software, HubSpot integrations, GTM systems, and AI automation for companies with 20 to 50 employees and $50 million to $500 million in annual revenue in Washington, DC, Northern Virginia, and Maryland.",
  keywords: [
    "Sam Loiterstein",
    "fractional product leadership",
    "fractional CPO",
    "fractional CTO",
    "fractional CIO",
    "custom software Washington DC",
    "HubSpot integrations",
    "fractional HubSpot RevOps consultant",
    "GTM as a Service",
    "SDR and GTM systems",
    "AI automation small businesses",
    "association software",
    "Washington DC",
    "Northern Virginia",
    "Maryland",
  ],
  canonical: `${SITE_ORIGIN}/`,
  ogImage: `${SITE_ORIGIN}/og.png`,
  ogImageAlt: "Sam Loiterstein, fractional product leadership, custom software, HubSpot RevOps, and GTM systems in Washington, DC",
  twitterHandle: undefined as string | undefined,
  locale: "en_US",
  llmsTxt: `${SITE_ORIGIN}/llms.txt`,
  llmsFullTxt: `${SITE_ORIGIN}/llms-full.txt`,
  sameAs: [
    "https://www.linkedin.com/in/sam-loiterstein",
    "https://substack.com/@sloiterstein",
    "https://sloiterstein.substack.com",
    "https://github.com/samloiterstein-blip",
    "https://nxsconsultants.com",
  ],
  jobTitle: "Fractional product lead, custom software, HubSpot RevOps, and GTM systems",
  knowsAbout: [
    "AI operations",
    "Fractional product leadership",
    "Revenue operations",
    "GTM systems",
    "GTM as a Service",
    "SDR systems",
    "Nonprofit technology",
    "Startup software",
    "SMB AI workflows",
    "Custom internal tools",
    "CRM systems",
    "HubSpot",
    "Salesforce",
    "Workflow design",
    "Fractional CPO",
    "Fractional CTO",
    "Fractional CIO",
    "HubSpot integrations",
    "AI automation",
    "Association software",
  ],
} as const;
