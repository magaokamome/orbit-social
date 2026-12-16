"use client";

import { useState } from "react";
import { useRouter } from "@/lib/router";
import { AtSign, Bell, Heart, MessageCircle, Repeat2, UserPlus, BarChart3 } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Avatar, Button, EmptyState, PageHeader, Tabs, VerifiedBadge } from "@/components/ui";
import { cn, timeAgo } from "@/lib/utils";

type Filter = "all" | "verified" | "mentions";

function iconFor(type: string) {
  const cls = "h-5 w-5";
  switch (type) {
    case "like":
      return <Heart className={cn(cls, "fill-current text-like")} aria-hidden />;
    case "follow":
      return <UserPlus className={cn(cls, "text-link")} aria-hidden />;
    case "reply":
      return <MessageCircle className={cn(cls, "text-link")} aria-hidden />;
    case "mention":
      return <AtSign className={cn(cls, "text-link")} aria-hidden />;
    case "repost":
      return <Repeat2 className={cn(cls, "text-repost")} aria-hidden />;
    case "poll":
    case "poll_vote":
      return <BarChart3 className={cn(cls, "text-link")} aria-hidden />;
    default:
      return <Bell className={cn(cls, "text-link")} aria-hidden />;
  }
}

export default function NotificationsPage() {
  const router = useRouter();
  const { authUser, ready, notifications, userById, markNotificationsRead, openAuth, unreadCount } = useApp();
  const [filter, setFilter] = useState<Filter>("all");

  if (ready && !authUser) {
    return (
      <>
        <PageHeader title="通知" />
        <EmptyState
          icon={<Bell className="h-7 w-7" aria-hidden />}
          title="通知を見るにはログイン"
          description="フォローやリアクションの通知がここに届きます。"
          action={<Button onClick={() => openAuth("signin")}>ログイン / 新規登録</Button>}
        />
      </>
    );
  }

  const list = notifications
    .filter((n) => filter === "all" || (filter === "verified" ? userById(n.from).verified : n.type === "reply" || n.type === "mention"))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  async function open(id: string) {
    const n = notifications.find((x) => x.id === id);
    if (!n) return;
    if (!n.read) void markNotificationsRead([id]);
    if (n.postId) router.push(`/post/${n.postId}`);
    else if (n.from) router.push(`/u/${userById(n.from).handle}`);
  }

  return (
    <>
      <PageHeader
        title="通知"
        right={
          unreadCount ? (
            <Button variant="ghost" size="sm" onClick={() => markNotificationsRead(notifications.filter((n) => !n.read).map((n) => n.id))}>
              すべて既読にする
            </Button>
          ) : null
        }
      />
      <Tabs
        label="通知の絞り込み"
        value={filter}
        onChange={setFilter}
        tabs={[
          { id: "all", label: "すべて" },
          { id: "verified", label: "認証済み" },
          { id: "mentions", label: "メンション" },
        ]}
      />
      {list.length ? (
        <ul>
          {list.map((n) => {
            const u = userById(n.from);
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => open(n.id)}
                  className={cn("flex w-full gap-3 border-b px-4 py-4 text-left transition-colors hover:bg-muted/50", !n.read && "bg-accent/50")}
                >
                  <span className="flex w-8 shrink-0 justify-center pt-1">{iconFor(n.type)}</span>
                  <span className="min-w-0 flex-1">
                    <Avatar user={u} size="sm" />
                    <span className="mt-2 block text-[15px] leading-relaxed">
                      <strong className="inline-flex items-center gap-1 align-middle">
                        {u.name}
                        {u.verified ? <VerifiedBadge /> : null}
                      </strong>
                      {n.text}
                    </span>
                    <span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                      {timeAgo(n.at)}前
                      {!n.read ? <span className="inline-flex items-center gap-1 font-semibold text-link"><span className="h-1.5 w-1.5 rounded-full bg-primary ring-1 ring-ring/40" aria-hidden />未読</span> : null}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          icon={<Bell className="h-7 w-7" aria-hidden />}
          title={filter === "all" ? "通知はまだありません" : "該当する通知はありません"}
          description="誰かがあなたのポストに反応すると、ここに表示されます。"
        />
      )}
    </>
  );
}
