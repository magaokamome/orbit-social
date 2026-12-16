"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import Link from "@/lib/Link";
import { useRouter, useSearchParams } from "@/lib/router";
import { Search, SearchX, X } from "lucide-react";
import { useApp } from "@/components/app-context";
import { TrendList } from "@/components/AppShell";
import { FeedList } from "@/components/Feed";
import { queryLoader, useFeed } from "@/components/hooks";
import { EmptyState, PageHeader, Tabs } from "@/components/ui";
import { UserRow } from "@/components/UserRow";

type Tab = "posts" | "people" | "trending";

function ExploreInner() {
  const router = useRouter();
  const params = useSearchParams();
  const q = (params.get("q") || "").trim();
  const rawTab = params.get("tab");
  const tab: Tab = rawTab === "people" || rawTab === "trending" ? rawTab : "posts";
  const [input, setInput] = useState(q);
  const { users, meId, mutedIds } = useApp();

  useEffect(() => setInput(q), [q]);

  function go(next: { q?: string; tab?: Tab }) {
    const sp = new URLSearchParams();
    const nq = next.q ?? q;
    const nt = next.tab ?? tab;
    if (nq) sp.set("q", nq);
    if (nt !== "posts") sp.set("tab", nt);
    const qs = sp.toString();
    router.replace(`/explore${qs ? `?${qs}` : ""}`);
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    go({ q: input.trim(), tab: tab === "trending" ? "posts" : tab });
  }

  const lower = q.toLowerCase();
  const matchedIds = q
    ? users
        .filter((u) => (u.name + " " + u.handle).toLowerCase().includes(lower))
        .map((u) => u.id)
        .slice(0, 20)
    : [];
  const safe = q.replace(/[,()%*\\]/g, " ").trim();
  const loader =
    tab === "posts"
      ? queryLoader((query) => {
          let qq = query.is("reply_to", null);
          if (safe) {
            const authorClause = matchedIds.length ? `,author_id.in.(${matchedIds.join(",")})` : "";
            qq = qq.or(`body.ilike.%${safe}%${authorClause}`);
          }
          return qq;
        })
      : null;
  const feed = useFeed(`explore:${tab}:${q}:${matchedIds.join(",")}`, loader);
  const people = users.filter((u) => !mutedIds.includes(u.id) && (!q || (u.name + " " + u.handle + " " + u.bio).toLowerCase().includes(lower)));

  return (
    <>
      <PageHeader title="話題を検索" />
      <form onSubmit={onSubmit} role="search" className="px-4 pb-1 pt-3">
        <label className="relative block">
          <span className="sr-only">キーワードを検索</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="キーワードを検索"
            className="h-11 w-full rounded-full border border-transparent bg-muted pl-11 pr-11 text-[15px] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          />
          {input ? (
            <button
              type="button"
              aria-label="入力を消去"
              onClick={() => {
                setInput("");
                go({ q: "" });
              }}
              className="absolute right-2 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-background"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
        </label>
      </form>
      <Tabs
        label="検索の種類"
        value={tab}
        onChange={(t) => go({ tab: t })}
        tabs={[
          { id: "posts", label: "投稿" },
          { id: "people", label: "ユーザー" },
          { id: "trending", label: "トレンド" },
        ]}
      />
      {tab === "trending" ? (
        <TrendList />
      ) : tab === "people" ? (
        people.length ? (
          people.map((u) => <UserRow key={u.id} user={u} action={u.id === meId ? "none" : "follow"} />)
        ) : (
          <EmptyState icon={<SearchX className="h-7 w-7" aria-hidden />} title="ユーザーが見つかりません" description="別のキーワードをお試しください。" />
        )
      ) : (
        <>
          {q ? (
            <p className="border-b px-4 py-2.5 text-sm text-muted-foreground">
              「<strong className="text-foreground">{q}</strong>」の検索結果 ·{" "}
              <Link href="/explore" className="text-link hover:underline">
                クリア
              </Link>
            </p>
          ) : null}
          <FeedList
            feed={feed}
            emptyIcon={<SearchX className="h-7 w-7" aria-hidden />}
            emptyTitle={q ? "該当するポストがありません" : "まだ投稿がありません"}
            emptyDescription={q ? "別のキーワードをお試しください。" : undefined}
          />
        </>
      )}
    </>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<PageHeader title="話題を検索" />}>
      <ExploreInner />
    </Suspense>
  );
}
