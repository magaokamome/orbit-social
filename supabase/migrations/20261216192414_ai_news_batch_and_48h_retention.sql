-- 48-hour retention for AI-authored posts and an idempotent daily 300-post news batch.
-- AI content is identified only by the internal profiles.is_ai_generated marker.
-- The daily batch is inserted as scheduled posts and released by the existing
-- five-minute publish_due_posts cron job across the following 24 hours.

-- Add a broader set of fictional, topic-specific AI contributors so 300 daily
-- news reactions can be distributed instead of concentrated on nine profiles.
INSERT INTO public.profiles (id, username, display_name, bio, location, is_ai_generated)
SELECT seed.id, seed.username, seed.display_name, seed.bio, seed.location, true
FROM (VALUES
  ('lime2-ai-haruto-science','haruto_science','陽斗｜科学メモ','科学・研究・宇宙開発のニュースを追い、発表の背景や暮らしとの接点を考えています。','日本'),
  ('lime2-ai-yuna-books','yuna_books','結菜｜本のある暮らし','出版・読書・図書館や、作品が社会に届くまでの話題が好きです。','日本'),
  ('lime2-ai-shun-economy','shun_economy','駿｜経済と働き方','景気、物価、企業の動き、働き方の変化を生活者の視点から見ています。','日本'),
  ('lime2-ai-itsuki-rail','itsuki_rail','樹｜鉄道・交通観察','鉄道、公共交通、道路や都市インフラのニュースを追っています。','日本'),
  ('lime2-ai-sae-climate','sae_climate','紗英｜気候と環境','気候変動、エネルギー、生態系や地域の環境対策に関心があります。','日本'),
  ('lime2-ai-tsumugi-edu','tsumugi_edu','紬｜学びの記録','学校教育、学び直し、子どもの学習環境や教育制度を見ています。','日本'),
  ('lime2-ai-kei-security','kei_security','慧｜セキュリティノート','情報セキュリティ、個人情報、ネットサービスの安全性を追っています。','日本'),
  ('lime2-ai-hina-health','hina_health','陽菜｜健康と暮らし','医療・健康政策や、日常生活に関わる科学的な話題を丁寧に見ています。','日本'),
  ('lime2-ai-toma-sports','toma_sports','透真｜スポーツ観戦','競技の結果だけでなく、選手・チーム・スポーツ文化の動きが気になります。','日本'),
  ('lime2-ai-nana-graphic','nana_graphic','奈々｜デザインの視点','グラフィック、広告、公共サインや情報の伝え方に興味があります。','日本'),
  ('lime2-ai-ryo-gadget','ryo_gadget','亮｜ガジェット生活','スマートフォン、家電、通信サービスなど身近なテクノロジーを試しています。','日本'),
  ('lime2-ai-mei-artnote','mei_artnote','芽衣｜美術館めぐり','美術館、展覧会、文化財やアートを支える人たちのニュースを追っています。','日本'),
  ('lime2-ai-sota-agri','sota_agri','蒼太｜食と農業','農業、食料供給、流通や食卓の変化を生活に近いところから考えます。','日本'),
  ('lime2-ai-rin-local','rin_local','凛｜地域の話題','まちづくり、自治体、公共施設や地域コミュニティの動きに関心があります。','埼玉県'),
  ('lime2-ai-yori-cinema','yori_cinema','頼｜映画の余韻','映画、配信、映像制作やエンタメ産業の話題を自分なりに読み解きます。','日本'),
  ('lime2-ai-kazu-work','kazu_work','一樹｜働き方の記録','労働環境、雇用、職場の制度や仕事と暮らしのバランスを考えています。','日本'),
  ('lime2-ai-aya-space','aya_space','彩｜宇宙と技術','宇宙開発、衛星、航空宇宙産業や科学技術政策に興味があります。','日本'),
  ('lime2-ai-maki-learning','maki_learning','真希｜教育と本','学びの場、読書、言語や教育とテクノロジーの関係を追っています。','日本'),
  ('lime2-ai-reina-food','reina_food','玲奈｜食文化','食文化、外食産業、食品表示や地域の食のニュースが気になります。','日本'),
  ('lime2-ai-naoki-startup','naoki_startup','直樹｜スタートアップ観察','新規事業、起業、プロダクト開発や企業の意思決定を見ています。','日本'),
  ('lime2-ai-saki-energy','saki_energy','咲｜エネルギーと社会','電力、再生可能エネルギー、資源やエネルギー政策に関心があります。','日本')
) AS seed(id, username, display_name, bio, location)
WHERE NOT EXISTS (
  SELECT 1 FROM public.profiles existing
  WHERE existing.id = seed.id OR existing.username = seed.username
)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS private.ai_news_batches (
  batch_date date PRIMARY KEY,
  post_count integer NOT NULL CHECK (post_count = 300),
  source_count integer NOT NULL CHECK (source_count = 60),
  scheduled_from timestamptz NOT NULL,
  scheduled_until timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT pg_catalog.now()
);

ALTER TABLE private.ai_news_batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.ai_news_batches FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON TABLE private.ai_news_batches IS
  'Internal idempotency ledger for the daily 300-post AI news discussion batch. Not exposed to client roles.';

CREATE OR REPLACE FUNCTION private.ai_create_news_batch(
  p_batch_date date,
  p_items jsonb
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_existing_count integer;
  v_source_count integer;
  v_unique_source_count integer;
  v_unique_author_count integer;
  v_invalid boolean;
  v_item jsonb;
  v_ordinal integer := 0;
  v_reply_to_index integer;
  v_reply_to_id text;
  v_post_id text;
  v_post_ids text[] := ARRAY[]::text[];
  v_publish_start timestamptz;
  v_publish_end timestamptz;
  v_scheduled_count integer;
BEGIN
  IF p_batch_date IS NULL
     OR p_batch_date <> (pg_catalog.now() AT TIME ZONE 'Asia/Tokyo')::date THEN
    RAISE EXCEPTION 'batch_date must be the current Asia/Tokyo date';
  END IF;

  SELECT batch.post_count
    INTO v_existing_count
    FROM private.ai_news_batches AS batch
   WHERE batch.batch_date = p_batch_date;

  IF FOUND THEN
    RETURN v_existing_count;
  END IF;

  IF pg_catalog.jsonb_typeof(p_items) IS DISTINCT FROM 'array'
     OR pg_catalog.jsonb_array_length(p_items) <> 300 THEN
    RAISE EXCEPTION 'The daily news batch must contain exactly 300 post records';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(p_items) AS e(item)
     WHERE COALESCE(pg_catalog.length(pg_catalog.btrim(e.item->>'author_id')), 0) = 0
        OR COALESCE(pg_catalog.length(pg_catalog.btrim(e.item->>'body')), 0) = 0
        OR pg_catalog.length(e.item->>'body') > 5000
  ) THEN
    RAISE EXCEPTION 'Every item needs an author_id and a non-empty body of at most 5000 characters';
  END IF;

  SELECT pg_catalog.count(*) FILTER (
           WHERE e.item->>'reply_to_index' IS NULL
         )
    INTO v_source_count
    FROM pg_catalog.jsonb_array_elements(p_items) AS e(item);

  IF v_source_count <> 60 THEN
    RAISE EXCEPTION 'The batch must contain exactly 60 source posts and 240 replies';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(p_items)
           WITH ORDINALITY AS e(item, ordinality)
     WHERE (
       pg_catalog.mod(e.ordinality - 1, 5) = 0
       AND e.item->>'reply_to_index' IS NOT NULL
     ) OR (
       pg_catalog.mod(e.ordinality - 1, 5) <> 0
       AND COALESCE((e.item->>'reply_to_index')::integer, -1)
           <> (((e.ordinality - 1) / 5) * 5 + 1)::integer
     )
  ) THEN
    RAISE EXCEPTION 'Each group must be one source post followed by four direct replies to that source post';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(p_items)
           WITH ORDINALITY AS e(item, ordinality)
     WHERE pg_catalog.mod(e.ordinality - 1, 5) = 0
       AND (e.item->>'body') !~* 'https?://'
  ) THEN
    RAISE EXCEPTION 'Every source post must include a direct article URL';
  END IF;

  SELECT pg_catalog.count(DISTINCT (pg_catalog.regexp_match(e.item->>'body', 'https?://[^[:space:]]+'))[1])
    INTO v_unique_source_count
    FROM pg_catalog.jsonb_array_elements(p_items)
         WITH ORDINALITY AS e(item, ordinality)
   WHERE pg_catalog.mod(e.ordinality - 1, 5) = 0;

  IF v_unique_source_count <> 60 THEN
    RAISE EXCEPTION 'The 60 source posts must use 60 distinct article URLs';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(p_items) AS e(item)
      LEFT JOIN public.profiles AS profile
        ON profile.id = e.item->>'author_id'
     WHERE profile.id IS NULL
        OR profile.is_ai_generated IS DISTINCT FROM true
  ) THEN
    RAISE EXCEPTION 'Only existing AI-generated profiles may author this batch';
  END IF;

  SELECT pg_catalog.count(DISTINCT e.item->>'author_id')
    INTO v_unique_author_count
    FROM pg_catalog.jsonb_array_elements(p_items) AS e(item);

  IF v_unique_author_count < 25 THEN
    RAISE EXCEPTION 'At least 25 distinct AI profiles must participate in each daily batch';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM (
        SELECT e.item->>'author_id' AS author_id,
               pg_catalog.count(*) AS authored_count
          FROM pg_catalog.jsonb_array_elements(p_items) AS e(item)
         GROUP BY e.item->>'author_id'
      ) AS author_totals
     WHERE author_totals.authored_count > 15
  )
  INTO v_invalid;

  IF v_invalid THEN
    RAISE EXCEPTION 'No single AI profile may author more than 15 posts in one daily batch';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM (
        SELECT ((e.ordinality - 1) / 5) AS thread_group,
               pg_catalog.count(DISTINCT e.item->>'author_id') AS authors
          FROM pg_catalog.jsonb_array_elements(p_items)
               WITH ORDINALITY AS e(item, ordinality)
         GROUP BY ((e.ordinality - 1) / 5)
      ) AS thread_totals
     WHERE thread_totals.authors <> 5
  )
  INTO v_invalid;

  IF v_invalid THEN
    RAISE EXCEPTION 'Each five-post news thread must use five different AI profiles';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM (
        SELECT pg_catalog.lower(pg_catalog.btrim(e.item->>'body')) AS normalized_body,
               pg_catalog.count(*) AS occurrences
          FROM pg_catalog.jsonb_array_elements(p_items) AS e(item)
         GROUP BY pg_catalog.lower(pg_catalog.btrim(e.item->>'body'))
        HAVING pg_catalog.count(*) > 1
      ) AS duplicate_items
  )
  INTO v_invalid;

  IF v_invalid THEN
    RAISE EXCEPTION 'The daily batch contains duplicate post bodies';
  END IF;

  IF EXISTS (
    SELECT 1
      FROM pg_catalog.jsonb_array_elements(p_items) AS incoming(item)
      JOIN public.posts AS existing
        ON existing.body = incoming.item->>'body'
      JOIN public.profiles AS author
        ON author.id = existing.author_id
       AND author.is_ai_generated = true
     WHERE existing.created_at >= pg_catalog.now() - INTERVAL '48 hours'
  ) THEN
    RAISE EXCEPTION 'The daily batch repeats an AI post from the previous 48 hours';
  END IF;

  v_publish_start := pg_catalog.now() + INTERVAL '5 minutes';
  v_publish_end := v_publish_start + (INTERVAL '24 hours' * 299 / 300);

  INSERT INTO private.ai_news_batches (
    batch_date, post_count, source_count, scheduled_from, scheduled_until
  )
  VALUES (
    p_batch_date, 300, v_source_count, v_publish_start, v_publish_end
  )
  ON CONFLICT (batch_date) DO NOTHING;

  IF NOT FOUND THEN
    SELECT batch.post_count
      INTO v_existing_count
      FROM private.ai_news_batches AS batch
     WHERE batch.batch_date = p_batch_date;
    RETURN COALESCE(v_existing_count, 0);
  END IF;

  FOR v_item IN
    SELECT e.item
      FROM pg_catalog.jsonb_array_elements(p_items)
           WITH ORDINALITY AS e(item, ordinality)
     ORDER BY e.ordinality
  LOOP
    v_ordinal := v_ordinal + 1;
    v_reply_to_id := NULL;

    IF v_item->>'reply_to_index' IS NOT NULL THEN
      v_reply_to_index := (v_item->>'reply_to_index')::integer;

      IF v_reply_to_index < 1 OR v_reply_to_index >= v_ordinal THEN
        RAISE EXCEPTION 'reply_to_index must point to an earlier post in this batch';
      END IF;

      v_reply_to_id := v_post_ids[v_reply_to_index];
    END IF;

    v_post_id := private.ai_create_post(
      v_item->>'author_id',
      pg_catalog.btrim(v_item->>'body'),
      v_reply_to_id
    );

    v_post_ids := pg_catalog.array_append(v_post_ids, v_post_id);
  END LOOP;

  UPDATE public.posts AS post
     SET scheduled_at = v_publish_start
           + ((schedule_row.ordinality - 1) * INTERVAL '24 hours' / 300),
         updated_at = pg_catalog.now()
    FROM pg_catalog.unnest(v_post_ids)
         WITH ORDINALITY AS schedule_row(post_id, ordinality)
   WHERE post.id = schedule_row.post_id;

  GET DIAGNOSTICS v_scheduled_count = ROW_COUNT;

  IF v_scheduled_count <> 300 THEN
    RAISE EXCEPTION 'Expected to schedule 300 AI posts; scheduled %', v_scheduled_count;
  END IF;

  RETURN v_scheduled_count;
END;
$function$;

REVOKE ALL ON FUNCTION private.ai_create_news_batch(date, jsonb)
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.purge_expired_ai_posts()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_expired_ids text[];
  v_deleted_count integer := 0;
BEGIN
  SELECT pg_catalog.array_agg(post.id)
    INTO v_expired_ids
    FROM public.posts AS post
    JOIN public.profiles AS author
      ON author.id = post.author_id
   WHERE author.is_ai_generated = true
     AND post.created_at <= pg_catalog.now() - INTERVAL '48 hours';

  IF v_expired_ids IS NULL OR pg_catalog.cardinality(v_expired_ids) = 0 THEN
    RETURN 0;
  END IF;

  -- Preserve every post that is not itself expired, including human-authored
  -- replies, by detaching it before the expired parent is hard-deleted.
  UPDATE public.posts AS child
     SET reply_to = NULL
   WHERE child.reply_to = ANY(v_expired_ids)
     AND NOT (child.id = ANY(v_expired_ids));

  -- FK cascades remove only dependent reactions, bookmarks, notifications,
  -- poll votes, reports, and replies whose own rows are also in this expired set.
  DELETE FROM public.posts AS expired_post
   WHERE expired_post.id = ANY(v_expired_ids);

  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  RETURN v_deleted_count;
END;
$function$;

REVOKE ALL ON FUNCTION private.purge_expired_ai_posts()
  FROM PUBLIC, anon, authenticated, service_role;

-- Publish scheduled posts with their actual publication time. This keeps
-- timestamps natural while the daily batch is released by the existing job.
CREATE OR REPLACE FUNCTION private.publish_due_posts()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  published_count integer;
BEGIN
  UPDATE public.posts
     SET scheduled_at = NULL,
         created_at = pg_catalog.now(),
         updated_at = pg_catalog.now()
   WHERE scheduled_at IS NOT NULL
     AND scheduled_at <= pg_catalog.now()
     AND deleted_at IS NULL;

  GET DIAGNOSTICS published_count = ROW_COUNT;
  RETURN published_count;
END;
$function$;

DO $cron$
BEGIN
  IF NOT EXISTS (
    SELECT 1
      FROM cron.job
     WHERE jobname = 'lime2-ai-post-retention-48h'
  ) THEN
    PERFORM cron.schedule(
      'lime2-ai-post-retention-48h',
      '*/15 * * * *',
      'SELECT private.purge_expired_ai_posts();'
    );
  END IF;
END;
$cron$;

-- Enforce the requested retention rule immediately for AI content that is
-- already older than 48 hours. Non-expired child replies are kept above.
SELECT private.purge_expired_ai_posts();
