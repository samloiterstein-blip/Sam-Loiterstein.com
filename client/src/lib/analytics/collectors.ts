import type { AnalyticsQueue } from "./queue";

export const SECTION_IDS = [
  "top",
  "background",
  "practice-bridge",
  "offer",
  "approach",
  "press",
  "contact",
] as const;

const SCROLL_MARKS = [25, 50, 75, 100];

function resolveClickTarget(el: Element | null): string | null {
  let node: Element | null = el;
  while (node && node !== document.body) {
    const analytics = node.getAttribute("data-analytics");
    if (analytics) return analytics.slice(0, 200);

    if (node instanceof HTMLAnchorElement && node.href) {
      const label =
        node.getAttribute("aria-label") ||
        node.textContent?.trim() ||
        node.getAttribute("href") ||
        "link";
      return `link:${label}`.slice(0, 200);
    }

    if (node instanceof HTMLButtonElement) {
      const label =
        node.getAttribute("aria-label") ||
        node.textContent?.trim() ||
        node.type ||
        "button";
      return `button:${label}`.slice(0, 200);
    }

    if (node.id) return `#${node.id}`.slice(0, 200);
    node = node.parentElement;
  }
  return null;
}

function scrollPercent(): number {
  const doc = document.documentElement;
  const height = Math.max(doc.scrollHeight - window.innerHeight, 1);
  return Math.min(100, Math.max(0, Math.round((window.scrollY / height) * 100)));
}

export function attachCollectors(queue: AnalyticsQueue): () => void {
  const seenSections = new Set<string>();
  const seenScroll = new Set<number>();
  const sectionEntered = new Map<string, number>();
  let pageVisibleSince = document.visibilityState === "visible" ? Date.now() : 0;
  let pageEngagedMs = 0;

  queue.pushEvent({ type: "pageview" });

  const flushSectionTime = (id: string) => {
    const started = sectionEntered.get(id);
    if (started == null) return;
    const ms = Date.now() - started;
    sectionEntered.delete(id);
    if (ms >= 500) {
      queue.pushEvent({
        type: "section_engagement",
        props: { section: id, ms },
      });
    }
  };

  const flushPageTime = () => {
    if (pageVisibleSince) {
      pageEngagedMs += Date.now() - pageVisibleSince;
      pageVisibleSince = 0;
    }
    if (pageEngagedMs >= 500) {
      queue.pushEvent({
        type: "page_engagement",
        props: { ms: pageEngagedMs },
      });
      pageEngagedMs = 0;
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const id = entry.target.id;
        if (!id) continue;
        if (entry.isIntersecting && entry.intersectionRatio >= 0.35) {
          if (!seenSections.has(id)) {
            seenSections.add(id);
            queue.pushEvent({
              type: "section_view",
              props: { section: id },
            });
          }
          if (!sectionEntered.has(id)) sectionEntered.set(id, Date.now());
        } else {
          flushSectionTime(id);
        }
      }
    },
    { threshold: [0, 0.35, 0.6] }
  );

  for (const id of SECTION_IDS) {
    const el = document.getElementById(id);
    if (el) observer.observe(el);
  }

  const onClick = (e: MouseEvent) => {
    const target = e.target instanceof Element ? e.target : null;
    const label = resolveClickTarget(target);
    const doc = document.documentElement;
    const w = Math.max(doc.scrollWidth, window.innerWidth) || 1;
    const h = Math.max(doc.scrollHeight, window.innerHeight) || 1;
    const xPct = Math.min(100, Math.max(0, ((e.pageX || 0) / w) * 100));
    const yPct = Math.min(100, Math.max(0, ((e.pageY || 0) / h) * 100));

    queue.pushClick({
      target: label,
      xPct,
      yPct,
    });

    if (label) {
      queue.pushEvent({
        type: "click",
        props: { target: label },
      });
    }
  };

  const onScroll = () => {
    const depth = scrollPercent();
    for (const mark of SCROLL_MARKS) {
      if (depth >= mark && !seenScroll.has(mark)) {
        seenScroll.add(mark);
        queue.pushEvent({
          type: "scroll_depth",
          props: { depth: mark },
        });
      }
    }
  };

  const onVisibility = () => {
    if (document.visibilityState === "hidden") {
      for (const id of [...sectionEntered.keys()]) flushSectionTime(id);
      flushPageTime();
      void queue.flush(true);
    } else if (!pageVisibleSince) {
      pageVisibleSince = Date.now();
      for (const id of SECTION_IDS) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const visible = rect.top < window.innerHeight * 0.65 && rect.bottom > window.innerHeight * 0.35;
        if (visible && !sectionEntered.has(id)) sectionEntered.set(id, Date.now());
      }
    }
  };

  document.addEventListener("click", onClick, true);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", onVisibility);
  onScroll();

  return () => {
    observer.disconnect();
    document.removeEventListener("click", onClick, true);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    for (const id of [...sectionEntered.keys()]) flushSectionTime(id);
    flushPageTime();
  };
}
