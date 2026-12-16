"use client";

import { Bookmark } from "lucide-react";
import { useApp } from "@/components/app-context";
import { FeedList } from "@/components/Feed";
import { useFeed, type FeedLoader } from "@/components/hooks";
import { Button, EmptyState, PageHeader } from "@/components/ui";
import { fetchPostsByIds } from "@/lib/data";
import { supabase } from "@/lib/supabase";

const loader: FeedLoader = async (viewerId) => {
  if (!viewerId) return { posts: [], hasMore: false, cursor: null };
  const res = await supabase.from("bookmarks").select("post_id,created_at").eq("user_id", viewerId).order("created_at", { ascending: false }).limit(100);
  if (res.error) throw res.error;
  const ids = ((res.data || []) as { post_id: string }[]).map((r) => r.post_id);
  return { posts: await fetchPostsByIds(viewerId, ids), hasMore: false, cursor: null };
};

export default function BookmarksPage() {
  const { authUser, ready, openAuth } = useApp();
  const feed = useFeed("bookmarks", authUser ? loader : null);

  if (ready && !authUser) {
    return (
      <>
        <PageHeader title="ブックマーク" />
        <EmptyState
          icon={<Bookmark className="h-7 w-7" aria-hidden />}
          title="ブックマークにはログインが必要です"
          description="気になるポストを保存して、あとで見返せます。"
          action={<Button onClick={() => openAuth("signin")}>ログイン / 新規登録</Button>}
        />
      </>
    );
  }
  // ブックマーク解除したポストは即座に一覧から外す
  const shown = { ...feed, items: feed.items.filter((p) => p.bookmarked) };
  return (
    <>
      <PageHeader title="ブックマーク" subtitle="保存したポストは自分だけが見られます" />
      <FeedList
        feed={shown}
        emptyIcon={<Bookmark className="h-7 w-7" aria-hidden />}
        emptyTitle="ブックマークはまだありません"
        emptyDescription="ポストのしおりアイコンを押すと、ここに保存されます。"
      />
    </>
  );
}
