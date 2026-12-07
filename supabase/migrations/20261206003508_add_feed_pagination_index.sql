-- Match the public timeline's stable keyset ordering and soft-delete filter.
-- Keeps feed pagination efficient as the post table grows without changing query semantics.
create index if not exists posts_feed_created_id_idx
  on public.posts (created_at desc, id desc)
  where deleted_at is null;
