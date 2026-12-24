import { seo, SITE_ORIGIN } from "@/data/seo";
import { site } from "@/data/content";

/**
 * Homepage structured data for search and generative engines.
 * Rendered in the document so prerendered HTML includes JSON-LD.
 */
export function SeoSchema() {
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${SITE_ORIGIN}/#website`,
        url: SITE_ORIGIN,
        name: site.name,
        description: seo.description,
        inLanguage: "en-US",
        publisher: { "@id": `${SITE_ORIGIN}/#person` },
      },
      {
        "@type": "Person",
        "@id": `${SITE_ORIGIN}/#person`,
        name: site.name,
        url: SITE_ORIGIN,
        image: `${SITE_ORIGIN}/images/linkedin-headshot-crop.png`,
        jobTitle: seo.jobTitle,
        description: seo.description,
        email: site.email,
        address: {
          "@type": "PostalAddress",
          addressLocality: "Washington",
          addressRegion: "DC",
          addressCountry: "US",
        },
        knowsAbout: [...seo.knowsAbout],
        sameAs: [...seo.sameAs],
        worksFor: [
          {
            "@type": "Organization",
            name: "Nexus Consulting",
            url: "https://nxsconsultants.com",
          },
          {
            "@type": "Organization",
            name: "JamBase",
            url: "https://www.jambase.com",
          },
        ],
      },
      {
        "@type": "Organization",
        "@id": `${SITE_ORIGIN}/#organization`,
        name: site.name,
        url: SITE_ORIGIN,
        email: site.email,
        founder: { "@id": `${SITE_ORIGIN}/#person` },
      },
      {
        "@type": "ProfessionalService",
        "@id": `${SITE_ORIGIN}/#services`,
        name: "Sam Loiterstein: fractional product leadership, custom software, HubSpot RevOps, and GTM systems",
        url: SITE_ORIGIN,
        description:
          "Fractional product leadership, custom software, HubSpot integrations, GTM systems, AI automation, and association systems for companies with 20 to 50 employees and $50 million to $500 million in annual revenue in Washington, DC, Northern Virginia, and Maryland.",
        provider: { "@id": `${SITE_ORIGIN}/#person` },
        areaServed: [
          { "@type": "City", name: "Washington, DC" },
          { "@type": "AdministrativeArea", name: "Northern Virginia" },
          { "@type": "State", name: "Maryland" },
        ],
        serviceType: [
          "Fractional product leadership",
          "Fractional CPO",
          "Fractional CTO",
          "Fractional CIO",
          "Custom software",
          "HubSpot integrations",
          "Revenue operations",
          "GTM as a Service",
          "SDR and GTM systems",
          "AI automation",
          "Association software",
          "Nonprofit technology",
        ],
        makesOffer: [
          {
            "@type": "Offer",
            name: "Rapid prototyping",
            url: `${SITE_ORIGIN}/fractional-product-leadership.html`,
            priceCurrency: "USD",
            description: "Rapid prototyping from $1,000 to $2,500, depending on length and scope.",
            priceSpecification: {
              "@type": "PriceSpecification",
              minPrice: 1000,
              maxPrice: 2500,
              priceCurrency: "USD",
            },
          },
          {
            "@type": "Offer",
            name: "Custom product build",
            url: `${SITE_ORIGIN}/custom-software-for-growing-organizations.html`,
            description: "Priced after scope.",
          },
          {
            "@type": "Offer",
            name: "Fractional operating partner",
            url: `${SITE_ORIGIN}/fractional-product-leadership.html`,
            priceCurrency: "USD",
            price: 250,
            description: "Fractional operating partner at $250/hr.",
            priceSpecification: {
              "@type": "UnitPriceSpecification",
              price: 250,
              priceCurrency: "USD",
              unitText: "hour",
            },
          },
        ],
      },
    ],
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }}
    />
  );
}
