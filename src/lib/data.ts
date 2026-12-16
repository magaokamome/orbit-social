import { supabase } from "./supabase";
import type { Post, Profile, ReplyPermission } from "./types";

export const POSTS_PAGE_SIZE = 30;

const POST_COLUMNS: string =
  "id,author_id,body,created_at,likes_count,reposts_count,replies_count,views_count,media_urls,gif_label,poll_options,poll_duration,warning,location,reply_permission,reply_to,deleted_at,scheduled_at,poll_expires_at,visibility";

export const PROFILE_COLUMNS: string =
  "id,username,display_name,bio,location,website,created_at,followers_count,following_count,is_verified,avatar_url,cover_url";

type PostRow = {
  id: string;
  author_id: string;
  body: string | null;
  created_at: string;
  likes_count: number | null;
  reposts_count: number | null;
  replies_count: number | null;
  views_count: number | null;
  media_urls: string[] | null;
  gif_label: string | null;
  poll_options: string[] | null;
  poll_duration: string | null;
  warning: string | null;
  location: string | null;
  reply_permission: string | null;
  reply_to: string | null;
  scheduled_at: string | null;
  poll_expires_at: string | null;
};

type PollRow = { post_id: string; option_index: number; vote_count: number; viewer_option_index: number | null };

export type ProfileRow = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  created_at: string;
  followers_count: number | null;
  following_count: number | null;
  is_verified: boolean | null;
  avatar_url: string | null;
  cover_url: string | null;
};

export function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    name: row.display_name || row.username || "Lime2",
    handle: row.username,
    bio: row.bio || "",
    location: row.location || "",
    website: row.website || "",
    createdAt: row.created_at,
    followers: row.followers_count || 0,
    following: row.following_count || 0,
    verified: !!row.is_verified,
    avatarUrl: row.avatar_url || "",
    coverUrl: row.cover_url || "",
  };
}

function pollExpiry(row: PostRow): string | null {
  const saved = Date.parse(row.poll_expires_at || "");
  if (Number.isFinite(saved)) return new Date(saved).toISOString();
  const durations: Record<string, number> = { "1日": 86400000, "3日": 259200000, "7日": 604800000 };
  const ms = durations[row.poll_duration || ""] || 86400000;
  const start = Date.parse(row.scheduled_at || row.created_at || "");
  return Number.isFinite(start) ? new Date(start + ms).toISOString() : null;
}

function isPublished(row: PostRow, now = Date.now()): boolean {
  if (!row.scheduled_at) return true;
  const at = Date.parse(row.scheduled_at);
  return Number.isFinite(at) && at <= now;
}

function mapPost(
  row: PostRow,
  sets: { likes: Set<string>; reposts: Set<string>; bookmarks: Set<string>; polls: PollRow[] },
): Post {
  const options = Array.isArray(row.poll_options) ? row.poll_options : null;
  const rows = sets.polls.filter((p) => p.post_id === row.id);
  const poll = options
    ? {
        options,
        votes: options.map((_, i) => Number(rows.find((r) => r.option_index === i)?.vote_count || 0)),
        voted: rows.find((r) => r.viewer_option_index !== null && r.viewer_option_index !== undefined)?.viewer_option_index ?? null,
        duration: row.poll_duration || "1日",
        expiresAt: pollExpiry(row),
      }
    : null;
  const permission = (row.reply_permission || "everyone") as ReplyPermission;
  return {
    id: row.id,
    userId: row.author_id,
    text: row.body || "",
    createdAt: row.created_at,
    likes: row.likes_count || 0,
    reposts: row.reposts_count || 0,
    replies: row.replies_count || 0,
    views: row.views_count || 0,
    liked: sets.likes.has(row.id),
    reposted: sets.reposts.has(row.id),
    bookmarked: sets.bookmarks.has(row.id),
    media: Array.isArray(row.media_urls) ? row.media_urls : [],
    gif: row.gif_label || "",
    poll,
    warning: row.warning || "",
    location: row.location || "",
    replyPermission: permission,
    replyTo: row.reply_to || null,
    scheduledAt: row.scheduled_at || null,
  };
}

function basePostQuery() {
  return supabase.from("posts").select(POST_COLUMNS).is("deleted_at", null);
}
export type PostQuery = ReturnType<typeof basePostQuery>;

export type Cursor = { createdAt: string; id: string };

export type FetchPostsOptions = {
  limit?: number;
  cursor?: Cursor | null;
  /** true の場合、並び順・ページングを呼び出し側（ids 指定など）に任せる */
  unordered?: boolean;
};

export type FetchPostsResult = { posts: Post[]; hasMore: boolean; cursor: Cursor | null };

/** 投稿を取得し、いいね・リポスト・ブックマーク・投票の状態を付与して返す */
export async function fetchPosts(
  viewerId: string | null,
  modify?: (q: PostQuery) => PostQuery,
  options: FetchPostsOptions = {},
): Promise<FetchPostsResult> {
  const limit = options.limit ?? POSTS_PAGE_SIZE;
  let q = basePostQuery();
  if (modify) q = modify(q);
  if (!options.unordered) {
    if (options.cursor) {
      const c = options.cursor;
      q = q.or(`created_at.lt.${c.createdAt},and(created_at.eq.${c.createdAt},id.lt.${c.id})`);
    }
    q = q.order("created_at", { ascending: false }).order("id", { ascending: false }).limit(limit);
  }
  const res = await q;
  if (res.error) throw res.error;
  const all = (res.data || []) as unknown as PostRow[];
  const rows = all.filter((r) => isPublished(r));
  const last = all[all.length - 1];
  const result: FetchPostsResult = {
    posts: [],
    hasMore: !options.unordered && all.length === limit,
    cursor: last ? { createdAt: last.created_at, id: last.id } : null,
  };
  if (!rows.length) return result;

  const ids = rows.map((r) => r.id);
  const pollIds = rows.filter((r) => Array.isArray(r.poll_options) && r.poll_options.length).map((r) => r.id);
  const [likesR, repostsR, bookmarksR, pollsR] = await Promise.all([
    viewerId ? supabase.from("post_likes").select("post_id").eq("user_id", viewerId).in("post_id", ids) : null,
    viewerId ? supabase.from("reposts").select("post_id").eq("user_id", viewerId).in("post_id", ids) : null,
    viewerId ? supabase.from("bookmarks").select("post_id").eq("user_id", viewerId).in("post_id", ids) : null,
    pollIds.length ? supabase.rpc("get_poll_results", { p_post_ids: pollIds }) : null,
  ]);
  const toSet = (r: typeof likesR) => new Set(((r?.data || []) as { post_id: string }[]).map((x) => x.post_id));
  const sets = {
    likes: toSet(likesR),
    reposts: toSet(repostsR),
    bookmarks: toSet(bookmarksR),
    polls: ((pollsR?.data || []) as PollRow[]) ?? [],
  };
  result.posts = rows.map((r) => mapPost(r, sets));
  return result;
}

/** ID 指定で投稿を取得（指定順を維持） */
export async function fetchPostsByIds(viewerId: string | null, ids: string[]): Promise<Post[]> {
  if (!ids.length) return [];
  const { posts } = await fetchPosts(viewerId, (q) => q.in("id", ids), { unordered: true });
  const map = new Map(posts.map((p) => [p.id, p]));
  return ids.map((id) => map.get(id)).filter((p): p is Post => !!p);
}
