"use client";

import { useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import type { Post } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useApp } from "./app-context";
import { CharCount } from "./ComposeDialog";
import type { ComposeTool } from "./AppProvider";
import { PostCard } from "./PostCard";
import { Avatar, Button, EmptyState, ErrorState, PostSkeleton } from "./ui";
import { BarChart3, CalendarClock, MapPin, Smile } from "lucide-react";

type FeedState = {
  items: Post[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  loadMore: () => void;
  reload: () => void;
};

export function FeedList({
  feed,
  emptyTitle = "まだ投稿がありません",
  emptyDescription = "気になる人をフォローしたり、最初の投稿をしてみましょう。",
  emptyAction,
  emptyIcon,
}: {
  feed: FeedState;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
  emptyIcon?: ReactNode;
}) {
  if (feed.loading && !feed.items.length) return <PostSkeleton />;
  if (feed.error && !feed.items.length) return <ErrorState message={feed.error} onRetry={feed.reload} />;
  if (!feed.items.length) return <EmptyState icon={emptyIcon} title={emptyTitle} description={emptyDescription} action={emptyAction} />;
  return (
    <div>
      {feed.items.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
      {feed.hasMore ? (
        <div className="flex justify-center p-5">
          <Button variant="outline" onClick={feed.loadMore} disabled={feed.loadingMore}>
            {feed.loadingMore ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {feed.loadingMore ? "読み込み中…" : "さらに読み込む"}
          </Button>
        </div>
      ) : (
        <p className="px-4 py-8 text-center text-xs text-muted-foreground">これ以上のポストはありません</p>
      )}
    </div>
  );
}

/** ホーム・返信用のインライン投稿フォーム。詳細な投稿ツールは投稿ダイアログへ引き継ぎます。 */
export function Composer({ replyTo, placeholder = "いまどうしてる？", cta = "ポストする", compact }: { replyTo?: string | null; placeholder?: string; cta?: string; compact?: boolean }) {
  const { me, authUser, createPost, openCompose, openAuth, ready } = useApp();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);

  if (ready && !authUser) {
    return (
      <div className="flex items-center justify-between gap-3 border-b bg-gradient-hero px-4 py-4">
        <div className="min-w-0">
          <p className="font-bold">{replyTo ? "返信するにはログインが必要です" : "Lime2に参加しよう"}</p>
          <p className="text-sm text-muted-foreground">{replyTo ? "ログインして会話に参加しましょう。" : "ログインしてポストを共有しましょう。"}</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="outline" onClick={() => openAuth("signin")}>
            ログイン
          </Button>
          <Button size="sm" onClick={() => openAuth("signup")}>
            登録
          </Button>
        </div>
      </div>
    );
  }

  const tools: { tool: ComposeTool; label: string; icon: ReactNode }[] = [
    { tool: "poll", label: "投票を追加", icon: <BarChart3 className="h-[18px] w-[18px]" aria-hidden /> },
    { tool: "emoji", label: "絵文字を追加", icon: <Smile className="h-[18px] w-[18px]" aria-hidden /> },
    { tool: "schedule", label: "予約投稿", icon: <CalendarClock className="h-[18px] w-[18px]" aria-hidden /> },
    { tool: "location", label: "位置情報を追加", icon: <MapPin className="h-[18px] w-[18px]" aria-hidden /> },
  ];

  async function submit() {
    setBusy(true);
    const id = await createPost({ text, replyTo: replyTo ?? null });
    setBusy(false);
    if (id) setText("");
  }

  return (
    <section className={cn("flex gap-3 border-b px-4", compact ? "py-3" : "py-4")} aria-label={replyTo ? "返信フォーム" : "ポスト作成"}>
      <Avatar user={me} />
      <div className="min-w-0 flex-1">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          maxLength={280}
          rows={text.length > 80 || text.includes("\n") ? 4 : 2}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && text.trim()) void submit();
          }}
          className="w-full resize-none bg-transparent py-2 text-lg placeholder:text-muted-foreground focus-visible:outline-none"
        />
        <div className="flex items-center gap-0.5 border-t pt-2">
          {tools.map((t) => (
            <button
              key={t.tool}
              type="button"
              title={t.label}
              aria-label={t.label}
              onClick={() => openCompose({ replyTo: replyTo ?? null, tool: t.tool, text })}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full text-link transition-colors hover:bg-accent"
            >
              {t.icon}
            </button>
          ))}
          <span className="flex-1" />
          {text ? <CharCount length={text.length} /> : null}
          <Button size="sm" className="ml-3" disabled={!text.trim() || busy} loading={busy} onClick={submit}>
            {cta}
          </Button>
        </div>
      </div>
    </section>
  );
}
