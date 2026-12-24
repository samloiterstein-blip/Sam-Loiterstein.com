import { buyerPages, caseStudies } from "@/data/content";

export function ServicePages() {
  return (
    <section id="services" className="scroll-mt-24 py-12 sm:py-14">
      <div className="container-page">
        <div className="h-px bg-sage-300/80" />
        <p className="mt-8 text-center text-[11px] font-medium uppercase tracking-[0.22em] text-sage-800 sm:mt-10 sm:text-xs">
          Services
        </p>
        <h2 className="mt-3 text-center font-display text-4xl font-medium tracking-tightish text-ink-900 sm:text-5xl">
          Services for the work teams hire
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-base leading-relaxed text-ink-600">
          Fractional product leadership, custom software, HubSpot RevOps, GTM systems, AI automation, and association
          systems for companies with 20 to 50 employees and $50 million to $500 million in annual revenue, in
          Washington, DC, Northern Virginia, and Maryland.
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {buyerPages.map((page) => (
            <li key={page.href} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-soft">
              <a
                href={page.href}
                data-analytics={`service:${page.href.replace(/^\//, "").replace(/\.html$/, "")}`}
                className="font-display text-xl leading-snug text-ink-900 underline-offset-4 hover:underline"
              >
                {page.label}
              </a>
              <p className="mt-3 text-sm leading-relaxed text-ink-700">{page.summary}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function CaseStudyIndex() {
  return (
    <section id="cases" className="scroll-mt-24 pb-12 sm:pb-14">
      <div className="container-page">
        <div className="h-px bg-sage-300/80" />
        <p className="mt-8 text-center text-[11px] font-medium uppercase tracking-[0.22em] text-sage-800 sm:mt-10 sm:text-xs">
          Case studies
        </p>
        <h2 className="mt-3 text-center font-display text-4xl font-medium tracking-tightish text-ink-900 sm:text-5xl">
          Six published cases
        </h2>
        <p className="mx-auto mt-4 max-w-2xl text-center text-base leading-relaxed text-ink-600">
          Each case names the client or project, the work I owned, and the result the record can support.{" "}
          <a href="/case-studies/" data-analytics="cases:index" className="font-medium text-sage-800 underline-offset-4 hover:underline">
            Open the full case study index
          </a>
          .
        </p>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {caseStudies.map((study) => (
            <li key={study.href} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-soft">
              <a
                href={study.href}
                data-analytics={`case:${study.href.replace(/^\/case-studies\//, "").replace(/\.html$/, "")}`}
                className="font-display text-xl leading-snug text-ink-900 underline-offset-4 hover:underline"
              >
                {study.label}
              </a>
              <p className="mt-3 text-sm leading-relaxed text-ink-700">{study.summary}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
