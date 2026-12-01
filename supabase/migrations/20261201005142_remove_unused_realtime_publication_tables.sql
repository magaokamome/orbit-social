-- Keep the Realtime publication aligned with the frontend's active subscriptions.
-- Like/repost triggers update public.posts counters, so the posts stream covers both.
-- Poll-vote changes also update public.posts.updated_at through their trigger.
ALTER PUBLICATION supabase_realtime DROP TABLE public.post_likes, public.reposts;
