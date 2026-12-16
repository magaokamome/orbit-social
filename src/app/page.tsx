"use client";

import { useState } from "react";
import { Sprout, Users } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Composer, FeedList } from "@/components/Feed";
import { queryLoader, useFeed } from "@/components/hooks";
import { Button, PageHeader, Tabs } from "@/components/ui";

type Timeline = "for-you" | "following";

export default function HomePage() {
  const { meId, following, authUser, openAuth, ready, openCompose } = useApp();
  const [tab, setTab] = useState<Timeline>("for-you");

  const followingKey = [...following].sort().join(",");
  const needsAuth = tab === "following" && ready && !authUser;
  const loader =
    tab === "for-you"
      ? queryLoader((q) => q.is("reply_to", null))
      : authUser && meId
        ? queryLoader((q) => q.is("reply_to", null).in("author_id", [...following, meId]))
        : null;
  const feed = useFeed(`home:${tab}:${followingKey}`, loader);

  return (
    <>
      <PageHeader title="ホーム" />
      <div className="sticky top-14 z-10 backdrop-blur-xl">
        <Tabs
          label="タイムライン"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "for-you", label: "おすすめ" },
            { id: "following", label: "フォロー中" },
          ]}
        />
      </div>
      <div className="hidden sm:block">
        <Composer />
      </div>
      {needsAuth ? (
        <div className="px-6 py-14 text-center">
          <h2 className="text-xl font-bold">フォロー中のタイムラインを見るにはログイン</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">ログインすると、フォローしている人のポストがここに表示されます。</p>
          <Button className="mt-5" onClick={() => openAuth("signin")}>
            ログイン / 新規登録
          </Button>
        </div>
      ) : (
        <FeedList
          feed={feed}
          emptyIcon={tab === "following" ? <Users className="h-7 w-7" aria-hidden /> : <Sprout className="h-7 w-7" aria-hidden />}
          emptyTitle={tab === "following" ? "フォロー中のポストはまだありません" : "まだ投稿がありません"}
          emptyDescription={tab === "following" ? "気になるアカウントをフォローすると、ここにポストが並びます。" : "気になる人をフォローしたり、最初の投稿をしてみましょう。"}
          emptyAction={<Button onClick={() => openCompose()}>ポストする</Button>}
        />
      )}
    </>
  );
}
