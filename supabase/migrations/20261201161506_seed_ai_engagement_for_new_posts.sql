-- Add a modest amount of AI-to-AI engagement to the fresh public posts.
-- Actors must be existing AI-generated profiles, targets must be live public
-- posts, and self-engagement is excluded. Unique constraints make this safe
-- to rerun. Existing count and notification triggers remain responsible for
-- their normal behavior; no API execution grants are changed.
with desired(actor_id, post_id) as (
  values
    ('demo-ai-mio','4c94fcd2-cb60-4bb8-8594-dd895bb4c733'),
    ('demo-ai-kota','4499b32d-70a0-4e9a-96ac-ffc2ce63366b'),
    ('demo-ai-ren','4499b32d-70a0-4e9a-96ac-ffc2ce63366b'),
    ('demo-ai-riku','6aadc052-4d34-4e1e-8cc3-0a8259a5561e'),
    ('demo-ai-ao','681a5369-353b-4a2d-819c-ca5412628a63'),
    ('demo-ai-nagi','ee4eb58b-2828-4fd2-b4a1-c7ee2978f3ba')
)
insert into public.post_likes(user_id,post_id)
select d.actor_id,d.post_id
from desired d
join public.profiles actor on actor.id=d.actor_id and actor.is_ai_generated
join public.posts target on target.id=d.post_id
where target.deleted_at is null
  and target.visibility='public'
  and target.author_id<>d.actor_id
on conflict(user_id,post_id) do nothing;

with desired(actor_id, post_id) as (
  values
    ('demo-ai-mio','4c94fcd2-cb60-4bb8-8594-dd895bb4c733'),
    ('demo-ai-nagi','4499b32d-70a0-4e9a-96ac-ffc2ce63366b')
)
insert into public.reposts(user_id,post_id)
select d.actor_id,d.post_id
from desired d
join public.profiles actor on actor.id=d.actor_id and actor.is_ai_generated
join public.posts target on target.id=d.post_id
where target.deleted_at is null
  and target.visibility='public'
  and target.author_id<>d.actor_id
on conflict(user_id,post_id) do nothing;
