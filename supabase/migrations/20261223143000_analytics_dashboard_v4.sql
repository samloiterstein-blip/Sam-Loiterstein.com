-- Analytics dashboard v4: current-site events, UTM/channel fields, crawler log,
-- first-touch landing path, and expanded reporting.

ALTER TABLE public.events DROP CONSTRAINT IF EXISTS events_type_check;
ALTER TABLE public.events
  ADD CONSTRAINT events_type_check
  CHECK (type IN (
    'pageview',
    'section_view',
    'scroll_depth',
    'click',
    'section_engagement',
    'page_engagement',
    'chat',
    'conversion'
  ));

ALTER TABLE public.sessions
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_medium text,
  ADD COLUMN IF NOT EXISTS utm_campaign text,
  ADD COLUMN IF NOT EXISTS channel text,
  ADD COLUMN IF NOT EXISTS channel_source text;

CREATE INDEX IF NOT EXISTS sessions_channel_idx ON public.sessions(channel);
CREATE INDEX IF NOT EXISTS events_type_ts_idx ON public.events(type, ts DESC);

CREATE TABLE IF NOT EXISTS public.crawler_hits (
  id bigserial PRIMARY KEY,
  ts timestamptz NOT NULL DEFAULT now(),
  bot text NOT NULL,
  path text NOT NULL,
  ua text
);

CREATE INDEX IF NOT EXISTS crawler_hits_ts_idx ON public.crawler_hits(ts DESC);
CREATE INDEX IF NOT EXISTS crawler_hits_bot_idx ON public.crawler_hits(bot);

ALTER TABLE public.crawler_hits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.crawler_hits FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.analytics_host(p_referrer text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_referrer IS NULL OR btrim(p_referrer) = '' THEN NULL
    ELSE lower(regexp_replace(
      coalesce(substring(p_referrer from 'https?://([^/]+)'), p_referrer),
      '^www\.',
      ''
    ))
  END;
$$;

CREATE OR REPLACE FUNCTION public.analytics_channel(
  p_referrer text,
  p_source_slug text,
  p_utm_source text,
  p_utm_medium text
) RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  host text := public.analytics_host(p_referrer);
  medium text := lower(coalesce(p_utm_medium, ''));
  source text := lower(coalesce(p_utm_source, ''));
BEGIN
  IF p_source_slug IS NOT NULL AND btrim(p_source_slug) <> '' THEN
    RETURN 'Campaign';
  END IF;

  IF medium IN ('email', 'e-mail', 'newsletter') OR source IN ('email', 'newsletter') THEN
    RETURN 'Email';
  END IF;

  IF medium IN ('cpc', 'ppc', 'paid', 'paid_social', 'display') THEN
    RETURN 'Campaign';
  END IF;

  IF host IS NULL THEN
    IF source <> '' THEN
      RETURN 'Campaign';
    END IF;
    RETURN 'Direct';
  END IF;

  IF host ~ '(chatgpt\.com|chat\.openai\.com|openai\.com|perplexity\.ai|claude\.ai|anthropic\.com|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|grok\.x\.ai|x\.ai|grok\.com|chat\.deepseek\.com|deepseek\.com|you\.com|meta\.ai|poe\.com|character\.ai)' THEN
    RETURN 'AI Assistant';
  END IF;

  IF host ~ '(^|\.)google\.' AND host !~ 'gemini\.google\.com' THEN
    RETURN 'Organic Search';
  END IF;
  IF host ~ '(bing\.com|duckduckgo\.com|yahoo\.com|baidu\.com|yandex\.|ecosia\.org|search\.brave\.com)' THEN
    RETURN 'Organic Search';
  END IF;

  IF host ~ '(linkedin\.com|lnkd\.in|twitter\.com|x\.com|t\.co|facebook\.com|instagram\.com|reddit\.com|youtube\.com|tiktok\.com)' THEN
    RETURN 'Organic Social';
  END IF;

  IF host ~ '(mail\.google\.com|outlook\.live\.com|outlook\.office\.com|mail\.yahoo\.com)' THEN
    RETURN 'Email';
  END IF;

  RETURN 'Referral';
END;
$$;

CREATE OR REPLACE FUNCTION public.analytics_channel_source(
  p_referrer text,
  p_source_slug text,
  p_utm_source text
) RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  host text := public.analytics_host(p_referrer);
BEGIN
  IF p_source_slug IS NOT NULL AND btrim(p_source_slug) <> '' THEN
    RETURN p_source_slug;
  END IF;
  IF p_utm_source IS NOT NULL AND btrim(p_utm_source) <> '' THEN
    RETURN lower(p_utm_source);
  END IF;
  IF host IS NULL THEN
    RETURN 'direct';
  END IF;
  IF host ~ 'chatgpt\.com|chat\.openai\.com|openai\.com' THEN RETURN 'ChatGPT'; END IF;
  IF host ~ 'perplexity\.ai' THEN RETURN 'Perplexity'; END IF;
  IF host ~ 'claude\.ai|anthropic\.com' THEN RETURN 'Claude'; END IF;
  IF host ~ 'gemini\.google\.com|bard\.google\.com' THEN RETURN 'Gemini'; END IF;
  IF host ~ 'copilot\.microsoft\.com' THEN RETURN 'Copilot'; END IF;
  IF host ~ 'grok\.x\.ai|x\.ai|grok\.com' THEN RETURN 'Grok'; END IF;
  IF host ~ 'deepseek\.com' THEN RETURN 'DeepSeek'; END IF;
  IF host ~ 'you\.com' THEN RETURN 'You.com'; END IF;
  IF host ~ 'meta\.ai' THEN RETURN 'Meta AI'; END IF;
  IF host ~ '(^|\.)google\.' THEN RETURN 'Google'; END IF;
  IF host ~ 'bing\.com' THEN RETURN 'Bing'; END IF;
  IF host ~ 'duckduckgo\.com' THEN RETURN 'DuckDuckGo'; END IF;
  RETURN host;
END;
$$;

DROP FUNCTION IF EXISTS public.analytics_upsert_session(uuid, uuid, timestamptz, timestamptz, text, text, text, text, integer, boolean);
DROP FUNCTION IF EXISTS public.analytics_upsert_session(uuid, uuid, timestamptz, timestamptz, text, text, text, text, integer, boolean, text, text, text);
DROP FUNCTION IF EXISTS public.analytics_upsert_session(uuid, uuid, timestamptz, timestamptz, text, text, text, text, integer, boolean, text, text, text, text);
DROP FUNCTION IF EXISTS public.analytics_upsert_session(uuid, uuid, timestamptz, timestamptz, text, text, text, text, integer, boolean, text, text, text, text, text, text, text, text, text);

CREATE OR REPLACE FUNCTION public.analytics_upsert_session(
  p_id uuid,
  p_visitor_id uuid,
  p_started_at timestamptz,
  p_ended_at timestamptz,
  p_referrer text,
  p_landing_path text,
  p_ua_device text,
  p_ua_browser text,
  p_screen_w integer,
  p_has_replay boolean,
  p_country text DEFAULT NULL,
  p_region text DEFAULT NULL,
  p_city text DEFAULT NULL,
  p_source_slug text DEFAULT NULL,
  p_utm_source text DEFAULT NULL,
  p_utm_medium text DEFAULT NULL,
  p_utm_campaign text DEFAULT NULL,
  p_channel text DEFAULT NULL,
  p_channel_source text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  resolved_channel text := COALESCE(
    NULLIF(btrim(p_channel), ''),
    public.analytics_channel(p_referrer, p_source_slug, p_utm_source, p_utm_medium)
  );
  resolved_source text := COALESCE(
    NULLIF(btrim(p_channel_source), ''),
    public.analytics_channel_source(p_referrer, p_source_slug, p_utm_source)
  );
BEGIN
  INSERT INTO sessions (
    id, visitor_id, started_at, ended_at, referrer, landing_path,
    ua_device, ua_browser, screen_w, has_replay, country, region, city, source_slug,
    utm_source, utm_medium, utm_campaign, channel, channel_source
  ) VALUES (
    p_id, p_visitor_id, p_started_at, p_ended_at, p_referrer, COALESCE(NULLIF(p_landing_path, ''), '/'),
    p_ua_device, p_ua_browser, p_screen_w, COALESCE(p_has_replay, false),
    p_country, p_region, p_city, NULLIF(lower(trim(p_source_slug)), ''),
    NULLIF(btrim(p_utm_source), ''), NULLIF(btrim(p_utm_medium), ''), NULLIF(btrim(p_utm_campaign), ''),
    resolved_channel, resolved_source
  )
  ON CONFLICT (id) DO UPDATE SET
    ended_at = COALESCE(EXCLUDED.ended_at, sessions.ended_at),
    referrer = COALESCE(sessions.referrer, EXCLUDED.referrer),
    landing_path = sessions.landing_path,
    ua_device = COALESCE(EXCLUDED.ua_device, sessions.ua_device),
    ua_browser = COALESCE(EXCLUDED.ua_browser, sessions.ua_browser),
    screen_w = COALESCE(EXCLUDED.screen_w, sessions.screen_w),
    has_replay = sessions.has_replay OR COALESCE(EXCLUDED.has_replay, false),
    country = COALESCE(sessions.country, EXCLUDED.country),
    region = COALESCE(sessions.region, EXCLUDED.region),
    city = COALESCE(sessions.city, EXCLUDED.city),
    source_slug = COALESCE(sessions.source_slug, EXCLUDED.source_slug),
    utm_source = COALESCE(sessions.utm_source, EXCLUDED.utm_source),
    utm_medium = COALESCE(sessions.utm_medium, EXCLUDED.utm_medium),
    utm_campaign = COALESCE(sessions.utm_campaign, EXCLUDED.utm_campaign),
    channel = COALESCE(sessions.channel, EXCLUDED.channel),
    channel_source = COALESCE(sessions.channel_source, EXCLUDED.channel_source);
END;
$$;

GRANT EXECUTE ON FUNCTION public.analytics_upsert_session(
  uuid, uuid, timestamptz, timestamptz, text, text, text, text, integer, boolean, text, text, text, text, text, text, text, text, text
) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.analytics_insert_crawler_hit(
  p_bot text,
  p_path text,
  p_ua text DEFAULT NULL
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_bot IS NULL OR btrim(p_bot) = '' OR p_path IS NULL OR btrim(p_path) = '' THEN
    RETURN;
  END IF;
  INSERT INTO crawler_hits (bot, path, ua)
  VALUES (left(btrim(p_bot), 80), left(btrim(p_path), 500), left(p_ua, 500));
END;
$$;

GRANT EXECUTE ON FUNCTION public.analytics_insert_crawler_hit(text, text, text) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.analytics_dashboard(
  p_token text,
  p_since timestamptz,
  p_until timestamptz DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
  range_end timestamptz := COALESCE(p_until, now() + interval '1 second');
BEGIN
  PERFORM public._analytics_assert_read_token(p_token);

  WITH sess AS (
    SELECT
      s.*,
      COALESCE(NULLIF(s.channel, ''), public.analytics_channel(s.referrer, s.source_slug, s.utm_source, s.utm_medium)) AS resolved_channel,
      COALESCE(NULLIF(s.channel_source, ''), public.analytics_channel_source(s.referrer, s.source_slug, s.utm_source)) AS resolved_source
    FROM sessions s
    WHERE s.started_at >= p_since
      AND s.started_at < range_end
  ),
  range_events AS (
    SELECT e.*
    FROM events e
    WHERE e.ts >= p_since
      AND e.ts < range_end
  ),
  session_engagement AS (
    SELECT
      sess.id,
      COALESCE(SUM(CASE WHEN e.type = 'page_engagement' THEN GREATEST(COALESCE((e.props->>'ms')::int, 0), 0) ELSE 0 END), 0) AS engagement_ms,
      COUNT(*) FILTER (WHERE e.type = 'pageview') AS pageviews,
      COUNT(*) FILTER (WHERE e.type = 'conversion') AS conversions
    FROM sess
    LEFT JOIN range_events e ON e.session_id = sess.id
    GROUP BY sess.id
  ),
  visitor_first AS (
    SELECT v.id, v.first_seen
    FROM visitors v
    WHERE v.id IN (SELECT visitor_id FROM sess)
  ),
  section_views AS (
    SELECT COALESCE(e.props->>'section', '(unknown)') AS name, count(*)::int AS count
    FROM range_events e
    WHERE e.type = 'section_view'
    GROUP BY 1
  ),
  section_time AS (
    SELECT
      COALESCE(e.props->>'section', '(unknown)') AS name,
      ROUND(AVG(GREATEST(COALESCE((e.props->>'ms')::numeric, 0), 0)))::int AS avg_ms
    FROM range_events e
    WHERE e.type = 'section_engagement'
    GROUP BY 1
  ),
  section_rows AS (
    SELECT
      COALESCE(v.name, t.name) AS name,
      COALESCE(v.count, 0) AS count,
      COALESCE(t.avg_ms, 0) AS avg_ms
    FROM section_views v
    FULL OUTER JOIN section_time t ON t.name = v.name
    ORDER BY COALESCE(v.count, 0) DESC
    LIMIT 20
  ),
  click_rows AS (
    SELECT COALESCE(NULLIF(e.props->>'target', ''), '(unlabeled)') AS name, count(*)::int AS count
    FROM range_events e
    WHERE e.type = 'click'
    GROUP BY 1
    ORDER BY count DESC
    LIMIT 50
  ),
  country_rows AS (
    SELECT COALESCE(NULLIF(upper(country), ''), '(unknown)') AS name, count(*)::int AS count
    FROM sess GROUP BY 1 ORDER BY count DESC LIMIT 50
  ),
  city_rows AS (
    SELECT
      CASE
        WHEN city IS NOT NULL AND country IS NOT NULL THEN city || ', ' || upper(country)
        WHEN city IS NOT NULL THEN city
        WHEN country IS NOT NULL THEN upper(country)
        ELSE '(unknown)'
      END AS name,
      count(*)::int AS count
    FROM sess GROUP BY 1 ORDER BY count DESC LIMIT 20
  ),
  referrer_rows AS (
    SELECT COALESCE(public.analytics_host(referrer), 'direct') AS name, count(*)::int AS count
    FROM sess GROUP BY 1 ORDER BY count DESC LIMIT 20
  ),
  device_rows AS (
    SELECT COALESCE(NULLIF(ua_device, ''), '(unknown)') AS name, count(*)::int AS count
    FROM sess GROUP BY 1 ORDER BY count DESC LIMIT 10
  ),
  browser_rows AS (
    SELECT COALESCE(NULLIF(ua_browser, ''), '(unknown)') AS name, count(*)::int AS count
    FROM sess GROUP BY 1 ORDER BY count DESC LIMIT 10
  ),
  daily_rows AS (
    SELECT
      to_char((started_at AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD') AS day,
      count(*)::int AS sessions,
      count(DISTINCT visitor_id)::int AS visitors
    FROM sess GROUP BY 1 ORDER BY 1
  ),
  source_rows AS (
    SELECT
      COALESCE(tl.name, NULLIF(s.source_slug, ''), 'No tracking link') AS name,
      COALESCE(s.source_slug, '') AS slug,
      count(*)::int AS count
    FROM sess s
    LEFT JOIN tracking_links tl ON tl.slug = s.source_slug
    WHERE s.source_slug IS NOT NULL
    GROUP BY 1, 2
    ORDER BY count DESC
  ),
  channel_rows AS (
    SELECT
      sess.resolved_channel AS name,
      count(*)::int AS sessions,
      count(*) FILTER (
        WHERE se.engagement_ms >= 10000 OR se.pageviews >= 2 OR se.conversions > 0
      )::int AS engaged,
      COALESCE(SUM(se.conversions), 0)::int AS conversions
    FROM sess
    JOIN session_engagement se ON se.id = sess.id
    GROUP BY 1
    ORDER BY sessions DESC
  ),
  source_medium_rows AS (
    SELECT
      sess.resolved_source || ' / ' || lower(sess.resolved_channel) AS name,
      count(*)::int AS count
    FROM sess
    GROUP BY 1
    ORDER BY count DESC
    LIMIT 25
  ),
  campaign_rows AS (
    SELECT COALESCE(NULLIF(utm_campaign, ''), source_slug, '(none)') AS name, count(*)::int AS count
    FROM sess
    WHERE utm_campaign IS NOT NULL OR source_slug IS NOT NULL
    GROUP BY 1
    ORDER BY count DESC
    LIMIT 20
  ),
  page_views AS (
    SELECT COALESCE(NULLIF(path, ''), '/') AS path, count(*)::int AS views
    FROM range_events
    WHERE type = 'pageview'
    GROUP BY 1
  ),
  page_time AS (
    SELECT COALESCE(NULLIF(path, ''), '/') AS path,
      ROUND(AVG(GREATEST(COALESCE((props->>'ms')::numeric, 0), 0)))::int AS avg_ms
    FROM range_events
    WHERE type = 'page_engagement'
    GROUP BY 1
  ),
  last_page AS (
    SELECT DISTINCT ON (session_id) session_id, COALESCE(NULLIF(path, ''), '/') AS path
    FROM range_events
    WHERE type = 'pageview'
    ORDER BY session_id, ts DESC
  ),
  page_exits AS (
    SELECT path, count(*)::int AS exits
    FROM last_page
    GROUP BY 1
  ),
  page_rows AS (
    SELECT
      COALESCE(v.path, t.path, x.path) AS path,
      COALESCE(v.views, 0) AS views,
      COALESCE(t.avg_ms, 0) AS avg_ms,
      COALESCE(x.exits, 0) AS exits
    FROM page_views v
    FULL OUTER JOIN page_time t ON t.path = v.path
    FULL OUTER JOIN page_exits x ON x.path = COALESCE(v.path, t.path)
    ORDER BY COALESCE(v.views, 0) DESC
    LIMIT 50
  ),
  seo_sess AS (
    SELECT * FROM sess WHERE resolved_channel = 'Organic Search'
  ),
  aio_sess AS (
    SELECT * FROM sess WHERE resolved_channel = 'AI Assistant'
  ),
  scroll_rows AS (
    SELECT
      CASE
        WHEN COALESCE((props->>'depth')::int, 0) <= 25 THEN '0-25'
        WHEN COALESCE((props->>'depth')::int, 0) <= 50 THEN '26-50'
        WHEN COALESCE((props->>'depth')::int, 0) <= 75 THEN '51-75'
        ELSE '76-100'
      END AS name,
      count(*)::int AS count
    FROM range_events
    WHERE type = 'scroll_depth'
    GROUP BY 1
  ),
  path_rows AS (
    SELECT
      COALESCE(NULLIF(s.landing_path, ''), '/') || ' → ' ||
      COALESCE((
        SELECT e.props->>'section'
        FROM range_events e
        WHERE e.session_id = s.id AND e.type = 'section_view'
        ORDER BY e.ts ASC
        OFFSET 1 LIMIT 1
      ), (
        SELECT COALESCE(NULLIF(e.path, ''), '/')
        FROM range_events e
        WHERE e.session_id = s.id AND e.type = 'pageview'
        ORDER BY e.ts ASC
        OFFSET 1 LIMIT 1
      ), 'exit') AS name,
      count(*)::int AS count
    FROM sess s
    GROUP BY 1
    ORDER BY count DESC
    LIMIT 20
  ),
  chat_counts AS (
    SELECT
      count(*) FILTER (WHERE props->>'action' = 'open')::int AS opens,
      count(*) FILTER (WHERE props->>'action' = 'close')::int AS closes,
      count(*) FILTER (WHERE props->>'action' = 'ask')::int AS asks,
      count(*) FILTER (WHERE props->>'action' = 'answer')::int AS answers,
      count(*) FILTER (WHERE props->>'action' = 'error')::int AS errors,
      count(*) FILTER (WHERE props->>'action' = 'contact')::int AS contacts
    FROM range_events
    WHERE type = 'chat'
  ),
  crawler_bot_rows AS (
    SELECT bot AS name, count(*)::int AS count
    FROM crawler_hits
    WHERE ts >= p_since AND ts < range_end
    GROUP BY 1
    ORDER BY count DESC
    LIMIT 20
  ),
  crawler_path_rows AS (
    SELECT path AS name, count(*)::int AS count
    FROM crawler_hits
    WHERE ts >= p_since AND ts < range_end
    GROUP BY 1
    ORDER BY count DESC
    LIMIT 20
  )
  SELECT jsonb_build_object(
    'visitors', (SELECT count(DISTINCT visitor_id) FROM sess),
    'sessions', (SELECT count(*) FROM sess),
    'pageviews', (SELECT count(*) FROM range_events WHERE type = 'pageview'),
    'new_visitors', (SELECT count(*) FROM visitor_first WHERE first_seen >= p_since AND first_seen < range_end),
    'returning_visitors', (SELECT count(*) FROM visitor_first WHERE first_seen < p_since),
    'repeat_visitors', (SELECT count(*) FROM visitor_first WHERE first_seen < p_since),
    'avg_engagement_ms', COALESCE((SELECT ROUND(AVG(engagement_ms))::int FROM session_engagement), 0),
    'engaged_sessions', (SELECT count(*) FROM session_engagement WHERE engagement_ms >= 10000 OR pageviews >= 2 OR conversions > 0),
    'bounce_sessions', (SELECT count(*) FROM session_engagement WHERE NOT (engagement_ms >= 10000 OR pageviews >= 2 OR conversions > 0)),
    'conversions', (SELECT count(*) FROM range_events WHERE type = 'conversion'),
    'chat_opens', COALESCE((SELECT opens FROM chat_counts), 0),
    'chat_asks', COALESCE((SELECT asks FROM chat_counts), 0),
    'sections', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count, 'avg_ms', avg_ms)) FROM section_rows), '[]'::jsonb),
    'top_clicks', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM click_rows), '[]'::jsonb),
    'countries', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM country_rows), '[]'::jsonb),
    'cities', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM city_rows), '[]'::jsonb),
    'referrers', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM referrer_rows), '[]'::jsonb),
    'devices', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM device_rows), '[]'::jsonb),
    'browsers', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM browser_rows), '[]'::jsonb),
    'daily', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('day', day, 'sessions', sessions, 'visitors', visitors) ORDER BY day)
      FROM daily_rows
    ), '[]'::jsonb),
    'sources', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', name, 'slug', slug, 'count', count) ORDER BY count DESC)
      FROM source_rows
    ), '[]'::jsonb),
    'channels', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', name, 'sessions', sessions, 'engaged', engaged, 'conversions', conversions) ORDER BY sessions DESC)
      FROM channel_rows
    ), '[]'::jsonb),
    'source_medium', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM source_medium_rows), '[]'::jsonb),
    'campaigns', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM campaign_rows), '[]'::jsonb),
    'pages', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'path', path,
        'views', views,
        'avg_ms', avg_ms,
        'exits', exits,
        'exit_rate', CASE WHEN views > 0 THEN ROUND((exits::numeric / views) * 100) ELSE 0 END
      ) ORDER BY views DESC)
      FROM page_rows
    ), '[]'::jsonb),
    'seo_sessions', (SELECT count(*) FROM seo_sess),
    'seo_engines', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', resolved_source, 'count', n) ORDER BY n DESC)
      FROM (SELECT resolved_source, count(*)::int AS n FROM seo_sess GROUP BY 1) q
    ), '[]'::jsonb),
    'seo_landings', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', landing_path, 'count', n) ORDER BY n DESC)
      FROM (SELECT COALESCE(NULLIF(landing_path, ''), '/') AS landing_path, count(*)::int AS n FROM seo_sess GROUP BY 1 ORDER BY n DESC LIMIT 20) q
    ), '[]'::jsonb),
    'aio_sessions', (SELECT count(*) FROM aio_sess),
    'aio_assistants', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', resolved_source, 'count', n) ORDER BY n DESC)
      FROM (SELECT resolved_source, count(*)::int AS n FROM aio_sess GROUP BY 1) q
    ), '[]'::jsonb),
    'aio_landings', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', landing_path, 'count', n) ORDER BY n DESC)
      FROM (SELECT COALESCE(NULLIF(landing_path, ''), '/') AS landing_path, count(*)::int AS n FROM aio_sess GROUP BY 1 ORDER BY n DESC LIMIT 20) q
    ), '[]'::jsonb),
    'aio_crawlers', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM crawler_bot_rows), '[]'::jsonb),
    'aio_crawler_urls', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM crawler_path_rows), '[]'::jsonb),
    'scroll_depth', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM scroll_rows), '[]'::jsonb),
    'paths', COALESCE((SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count)) FROM path_rows), '[]'::jsonb),
    'chat', COALESCE((SELECT jsonb_build_object(
      'opens', opens, 'closes', closes, 'asks', asks, 'answers', answers, 'errors', errors, 'contacts', contacts
    ) FROM chat_counts), jsonb_build_object('opens', 0, 'closes', 0, 'asks', 0, 'answers', 0, 'errors', 0, 'contacts', 0)),
    'story_clicks', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count) ORDER BY count DESC)
      FROM (
        SELECT COALESCE(NULLIF(props->>'target', ''), '(unlabeled)') AS name, count(*)::int AS count
        FROM range_events
        WHERE type = 'click' AND (props->>'target' LIKE 'writing:%' OR props->>'target' LIKE 'press:%')
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 25
      ) q
    ), '[]'::jsonb),
    'case_clicks', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('name', name, 'count', count) ORDER BY count DESC)
      FROM (
        SELECT COALESCE(NULLIF(props->>'target', ''), '(unlabeled)') AS name, count(*)::int AS count
        FROM range_events
        WHERE type = 'click' AND (props->>'target' LIKE 'work:%' OR props->>'target' LIKE 'case:%')
        GROUP BY 1
        ORDER BY count DESC
        LIMIT 25
      ) q
    ), '[]'::jsonb)
  ) INTO result;

  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.analytics_dashboard(text, timestamptz, timestamptz) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.analytics_channel(text, text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.analytics_channel_source(text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.analytics_host(text) TO anon, authenticated, service_role;
