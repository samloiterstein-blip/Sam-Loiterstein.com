(function () {
  if (window.__slAnalyticsStarted) return;
  if (navigator.webdriver) return;
  window.__slAnalyticsStarted = true;

  var VISITOR_KEY = "sl_vid";
  var SESSION_META_KEY = "sl_smeta";
  var SOURCE_KEY = "sl_source";
  var UTM_KEY = "sl_utm";
  var SESSION_MS = 30 * 60 * 1000;
  var COLLECT_URL = "/api/analytics/collect";
  var SCROLL_MARKS = [25, 50, 75, 100];

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      var v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function visitorId() {
    try {
      var existing = localStorage.getItem(VISITOR_KEY);
      if (existing) return existing;
      var id = uuid();
      localStorage.setItem(VISITOR_KEY, id);
      return id;
    } catch (e) {
      return uuid();
    }
  }

  function sessionMeta() {
    var now = Date.now();
    try {
      var raw = sessionStorage.getItem(SESSION_META_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.id && parsed.startedAt && now - (parsed.lastActivity || 0) < SESSION_MS) {
          parsed.lastActivity = now;
          sessionStorage.setItem(SESSION_META_KEY, JSON.stringify(parsed));
          return parsed;
        }
      }
    } catch (e) {}
    var meta = { id: uuid(), startedAt: new Date().toISOString(), lastActivity: now };
    try {
      sessionStorage.setItem(SESSION_META_KEY, JSON.stringify(meta));
    } catch (e) {}
    return meta;
  }

  function parseUa() {
    var ua = navigator.userAgent;
    var device = "desktop";
    if (/iPad|Tablet/i.test(ua)) device = "tablet";
    else if (/Mobi|Android|iPhone/i.test(ua)) device = "mobile";
    var browser = "other";
    if (/Edg\//i.test(ua)) browser = "edge";
    else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "chrome";
    else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "safari";
    else if (/Firefox\//i.test(ua)) browser = "firefox";
    return { device: device, browser: browser };
  }

  function clean(value, max) {
    if (!value) return null;
    var next = String(value).trim().slice(0, max);
    return next || null;
  }

  function captureAttribution() {
    var params = new URLSearchParams(window.location.search);
    var from = clean(params.get("from"), 64);
    var utmSource = clean(params.get("utm_source"), 120);
    var utmMedium = clean(params.get("utm_medium"), 80);
    var utmCampaign = clean(params.get("utm_campaign"), 120);
    try {
      if (from) sessionStorage.setItem(SOURCE_KEY, from.toLowerCase());
      if (utmSource || utmMedium || utmCampaign) {
        sessionStorage.setItem(UTM_KEY, JSON.stringify({ utmSource: utmSource, utmMedium: utmMedium, utmCampaign: utmCampaign }));
      }
    } catch (e) {}
    var stored = {};
    try {
      stored = JSON.parse(sessionStorage.getItem(UTM_KEY) || "{}") || {};
    } catch (e) {}
    var sourceSlug = from;
    try {
      sourceSlug = sourceSlug || sessionStorage.getItem(SOURCE_KEY);
    } catch (e) {}
    return {
      sourceSlug: sourceSlug || null,
      utmSource: utmSource || stored.utmSource || null,
      utmMedium: utmMedium || stored.utmMedium || null,
      utmCampaign: utmCampaign || stored.utmCampaign || null,
    };
  }

  function currentPath() {
    return window.location.pathname + window.location.hash || "/";
  }

  var vid = visitorId();
  var meta = sessionMeta();
  var ua = parseUa();
  var attribution = captureAttribution();
  var session = {
    id: meta.id,
    visitorId: vid,
    startedAt: meta.startedAt,
    referrer: document.referrer || null,
    landingPath: window.location.pathname + window.location.search + window.location.hash || "/",
    uaDevice: ua.device,
    uaBrowser: ua.browser,
    screenW: window.screen ? window.screen.width : window.innerWidth,
    hasReplay: false,
    sourceSlug: attribution.sourceSlug,
    utmSource: attribution.utmSource,
    utmMedium: attribution.utmMedium,
    utmCampaign: attribution.utmCampaign,
  };

  var events = [];
  var clicks = [];
  var timer = null;
  var seenScroll = {};
  var pageVisibleSince = document.visibilityState === "visible" ? Date.now() : 0;
  var pageEngagedMs = 0;

  function pushEvent(type, props) {
    events.push({ type: type, ts: new Date().toISOString(), path: currentPath(), props: props || {} });
    schedule();
  }

  function schedule() {
    if (timer != null) return;
    timer = window.setTimeout(function () {
      timer = null;
      flush(false);
    }, 2000);
  }

  function flush(ended) {
    if (!events.length && !clicks.length && !ended) return;
    var body = JSON.stringify({
      session: session,
      events: events.splice(0, events.length),
      clicks: clicks.splice(0, clicks.length),
      endedAt: ended ? new Date().toISOString() : null,
    });
    try {
      if (ended && navigator.sendBeacon) {
        navigator.sendBeacon(COLLECT_URL, new Blob([body], { type: "application/json" }));
      } else {
        fetch(COLLECT_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: body,
          keepalive: ended,
        });
      }
    } catch (e) {}
  }

  function resolveTarget(el) {
    var node = el;
    while (node && node !== document.body) {
      var named = node.getAttribute && node.getAttribute("data-analytics");
      if (named) return named.slice(0, 200);
      if (node.tagName === "A" && node.href) {
        return ("link:" + (node.getAttribute("aria-label") || node.textContent || node.getAttribute("href") || "link")).slice(0, 200);
      }
      if (node.tagName === "BUTTON") {
        return ("button:" + (node.getAttribute("aria-label") || node.textContent || "button")).slice(0, 200);
      }
      node = node.parentElement;
    }
    return null;
  }

  function scrollPercent() {
    var doc = document.documentElement;
    var height = Math.max(doc.scrollHeight - window.innerHeight, 1);
    return Math.min(100, Math.max(0, Math.round((window.scrollY / height) * 100)));
  }

  function flushPageTime() {
    if (pageVisibleSince) {
      pageEngagedMs += Date.now() - pageVisibleSince;
      pageVisibleSince = 0;
    }
    if (pageEngagedMs >= 500) {
      pushEvent("page_engagement", { ms: pageEngagedMs });
      pageEngagedMs = 0;
    }
  }

  pushEvent("pageview");

  document.addEventListener(
    "click",
    function (e) {
      var target = e.target instanceof Element ? e.target : null;
      var label = resolveTarget(target);
      var doc = document.documentElement;
      var w = Math.max(doc.scrollWidth, window.innerWidth) || 1;
      var h = Math.max(doc.scrollHeight, window.innerHeight) || 1;
      clicks.push({
        ts: new Date().toISOString(),
        path: currentPath(),
        target: label,
        xPct: Math.min(100, Math.max(0, ((e.pageX || 0) / w) * 100)),
        yPct: Math.min(100, Math.max(0, ((e.pageY || 0) / h) * 100)),
        vw: window.innerWidth,
        vh: window.innerHeight,
      });
      if (label) pushEvent("click", { target: label });
      if (label && /calendar\.app\.google|book a 30-minute/i.test(label + " " + ((target && target.closest && target.closest("a") && target.closest("a").href) || ""))) {
        pushEvent("conversion", { kind: "booking" });
      }
      schedule();
    },
    true
  );

  window.addEventListener(
    "scroll",
    function () {
      var depth = scrollPercent();
      for (var i = 0; i < SCROLL_MARKS.length; i += 1) {
        var mark = SCROLL_MARKS[i];
        if (depth >= mark && !seenScroll[mark]) {
          seenScroll[mark] = true;
          pushEvent("scroll_depth", { depth: mark });
        }
      }
    },
    { passive: true }
  );

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") {
      flushPageTime();
      flush(true);
    } else if (!pageVisibleSince) {
      pageVisibleSince = Date.now();
    }
  });
  window.addEventListener("pagehide", function () {
    flushPageTime();
    flush(true);
  });
})();
