"use client";

import { useEffect, useState } from "react";
import Link from "@/lib/Link";
import { useParams } from "@/lib/router";
import { MessageCircleOff } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Composer } from "@/components/Feed";
import { PostCard } from "@/components/PostCard";
import { LinkButton, EmptyState, ErrorState, PageHeader, PostSkeleton } from "@/components/ui";
import { fetchPosts, fetchPostsByIds } from "@/lib/data";
import { supabase, supaMessage } from "@/lib/supabase";
import type { Post } from "@/lib/types";

export default function PostDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { meId, ingest, posts, version, mutedIds } = useApp();
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [error, setError] = useState("");
  const [ancestorIds, setAncestorIds] = useState<string[]>([]);
  const [replyIds, setReplyIds] = useState<string[]>([]);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [target] = await fetchPostsByIds(meId, [id]);
        if (!alive) return;
        if (!target) {
          setState("missing");
          return;
        }
        // 返信元のスレッド（最大8件）
        const chain: Post[] = [];
        let cursor: string | null = target.replyTo;
        while (cursor && chain.length < 8) {
          const [parent] = await fetchPostsByIds(meId, [cursor]);
          if (!parent) break;
          chain.unshift(parent);
          cursor = parent.replyTo;
        }
        const replies = await fetchPosts(meId, (q) => q.eq("reply_to", id), { unordered: true });
        if (!alive) return;
        const sorted = [...replies.posts].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
        ingest([target, ...chain, ...sorted]);
        setAncestorIds(chain.map((p) => p.id));
        setReplyIds(sorted.map((p) => p.id));
        setState("ready");
      } catch (e) {
        if (!alive) return;
        setError(supaMessage(e));
        setState((s) => (s === "ready" ? s : "error"));
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, meId, version, nonce]);

  useEffect(() => {
    if (!meId) return;
    supabase.rpc("increment_post_view", { target_post_id: id }).then(({ error: e }) => {
      if (e) console.warn(e);
    });
  }, [id, meId]);

  const post = posts[id];

  if (state === "loading") {
    return (
      <>
        <PageHeader title="ポスト" back />
        <PostSkeleton count={3} />
      </>
    );
  }
  if (state === "error") {
    return (
      <>
        <PageHeader title="ポスト" back />
        <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
      </>
    );
  }
  if (state === "missing" || !post) {
    return (
      <>
        <PageHeader title="ポスト" back />
        <EmptyState
          icon={<MessageCircleOff className="h-7 w-7" aria-hidden />}
          title="このポストは表示できません"
          description="削除されたか、公開されていない可能性があります。"
          action={<LinkButton href="/">ホームへ戻る</LinkButton>}
        />
      </>
    );
  }

  const ancestors = ancestorIds.map((aid) => posts[aid]).filter(Boolean);
  const replies = replyIds.map((rid) => posts[rid]).filter((p) => p && !mutedIds.includes(p.userId));

  return (
    <>
      <PageHeader title="ポスト" back />
      {ancestors.map((p) => (
        <PostCard key={p.id} post={p} thread="above" />
      ))}
      <PostCard post={post} variant="detail" />
      <Composer replyTo={post.id} placeholder="返信をポスト" cta="返信" compact />
      {replies.length ? (
        replies.map((r) => <PostCard key={r.id} post={r} />)
      ) : (
        <p className="px-6 py-12 text-center text-sm text-muted-foreground">
          まだ返信はありません。最初の返信を書いてみましょう。
          <br />
          <Link href="/" className="mt-3 inline-block font-semibold text-link hover:underline">
            ホームへ戻る
          </Link>
        </p>
      )}
    </>
  );
}
