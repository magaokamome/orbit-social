"use client";

import Link from "@/lib/Link";
import { useRouter } from "@/lib/router";
import { useEffect, useState, type MouseEvent } from "react";
import { BarChart3, Bookmark, Heart, MapPin, MessageCircle, Repeat2, Share, ShieldAlert } from "lucide-react";
import { supabase, supaMessage } from "@/lib/supabase";
import type { Post, Profile } from "@/lib/types";
import { cn, fullDate, pollRemainingLabel, safeImageUrl, short, timeAgo, tokenizeText } from "@/lib/utils";
import { useApp } from "./app-context";
import { copyPostLink, PostMenu } from "./PostMenu";
import { Avatar, Button, Dialog, Spinner, VerifiedBadge } from "./ui";
import { UserRow } from "./UserRow";

/* ---------------------------------------------------------------- RichText */
export function RichText({ text, className }: { text: string; className?: string }) {
  const { userByHandle } = useApp();
  return (
    <p className={cn("whitespace-pre-wrap break-words [overflow-wrap:anywhere]", className)}>
      {tokenizeText(text).map((t, i) => {
        if (t.type === "text") return <span key={i}>{t.value}</span>;
        if (t.type === "link")
          return (
            <span key={i}>
              <a href={t.href} target="_blank" rel="noopener noreferrer" className="text-link underline-offset-2 hover:underline">
                {t.value}
              </a>
              {t.tail}
            </span>
          );
        if (t.type === "tag")
          return (
            <Link key={i} href={`/explore?q=${encodeURIComponent(t.value)}`} className="text-link hover:underline">
              {t.value}
            </Link>
          );
        const handle = t.value.slice(1);
        return userByHandle(handle) ? (
          <Link key={i} href={`/u/${handle}`} className="text-link hover:underline">
            {t.value}
          </Link>
        ) : (
          <span key={i} className="text-link">
            {t.value}
          </span>
        );
      })}
    </p>
  );
}

/* ---------------------------------------------------------------- Poll */
function PollCard({ post }: { post: Post }) {
  const { vote } = useApp();
  const poll = post.poll!;
  const total = poll.votes.reduce((a, b) => a + b, 0);
  const expired = !poll.expiresAt || Date.parse(poll.expiresAt) <= Date.now();
  const showResults = expired || poll.voted !== null;
  return (
    <div className="mt-3 space-y-2" role="group" aria-label="投票">
      {poll.options.map((option, i) => {
        const pct = total ? Math.round(((poll.votes[i] || 0) / total) * 100) : 0;
        const selected = poll.voted === i;
        return (
          <button
            key={i}
            type="button"
            disabled={expired || poll.voted !== null}
            onClick={() => vote(post.id, i)}
            aria-pressed={selected}
            className={cn(
              "relative flex min-h-11 w-full items-center justify-between gap-3 overflow-hidden rounded-xl border px-4 py-2 text-left text-sm font-semibold transition-colors",
              showResults ? "bg-card" : "hover:bg-accent",
              selected && "border-ring",
            )}
          >
            {showResults ? <span className={cn("absolute inset-y-0 left-0", selected ? "bg-primary/50" : "bg-muted")} style={{ width: `${pct}%` }} aria-hidden /> : null}
            <span className="relative flex items-center gap-1.5">
              {selected ? <span aria-hidden>✓</span> : null}
              {option}
            </span>
            {showResults ? <span className="relative tabular-nums">{pct}%</span> : null}
          </button>
        );
      })}
      <p className="text-xs text-muted-foreground">
        {total}票 · {pollRemainingLabel(poll.expiresAt)}
      </p>
    </div>
  );
}

/* ---------------------------------------------------------------- Media */
function PostMedia({ post }: { post: Post }) {
  const [revealed, setRevealed] = useState(!post.warning);
  const [viewer, setViewer] = useState<string | null>(null);
  const images = post.media.map(safeImageUrl).filter(Boolean).slice(0, 4);
  return (
    <>
      {post.warning && !revealed ? (
        <div className="mt-2 flex items-center gap-3 rounded-xl border bg-muted/60 px-4 py-3">
          <ShieldAlert className="h-5 w-5 shrink-0 text-warning" aria-hidden />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">センシティブな内容の可能性があります</p>
            <p className="truncate text-muted-foreground">{post.warning}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => setRevealed(true)}>
            表示する
          </Button>
        </div>
      ) : null}
      {revealed ? (
        <>
          {post.warning ? <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-warning"><ShieldAlert className="h-3.5 w-3.5" aria-hidden />{post.warning}</p> : null}
          {images.length ? (
            <div className={cn("mt-3 grid gap-0.5 overflow-hidden rounded-2xl border", images.length > 1 ? "grid-cols-2" : "grid-cols-1")}>
              {images.map((src, i) => (
                <button
                  key={src + i}
                  type="button"
                  onClick={() => setViewer(src)}
                  aria-label={`投稿画像${i + 1}を拡大`}
                  className={cn("block overflow-hidden bg-muted", images.length === 3 && i === 0 && "row-span-2")}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt="投稿画像"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className={cn("w-full object-cover", images.length === 1 ? "max-h-[28rem]" : "h-44 sm:h-52")}
                    onError={(e) => (e.currentTarget.style.display = "none")}
                  />
                </button>
              ))}
            </div>
          ) : null}
          {post.gif ? (
            <div className="mt-3 flex h-36 items-center justify-center gap-3 rounded-2xl bg-gradient-brand text-primary-foreground">
              <span className="rounded-md bg-primary-foreground px-2 py-0.5 text-xs font-extrabold text-primary">GIF</span>
              <strong className="text-lg">{post.gif}</strong>
            </div>
          ) : null}
        </>
      ) : null}
      {post.poll ? <PollCard post={post} /> : null}
      {post.location ? (
        <p className="mt-2 flex items-center gap-1 text-[13px] text-muted-foreground">
          <MapPin className="h-3.5 w-3.5" aria-hidden />
          {post.location}
        </p>
      ) : null}
      <Dialog open={!!viewer} onClose={() => setViewer(null)} title="画像を表示" size="lg" hideTitle>
        {viewer ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={viewer} alt="投稿画像" referrerPolicy="no-referrer" className="mx-auto max-h-[75vh] w-auto max-w-full object-contain" />
        ) : null}
      </Dialog>
    </>
  );
}

/* ---------------------------------------------------------------- Engagement dialog */
function EngagementDialog({ postId, type, onClose }: { postId: string; type: "likes" | "reposts"; onClose: () => void }) {
  const { users, toast } = useApp();
  const [people, setPeople] = useState<Profile[] | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const table = type === "likes" ? "post_likes" : "reposts";
      const res = await supabase.from(table).select("user_id,created_at").eq("post_id", postId).order("created_at", { ascending: false }).limit(100);
      if (!alive) return;
      if (res.error) {
        toast(supaMessage(res.error), "error");
        setPeople([]);
        return;
      }
      const ids = ((res.data || []) as { user_id: string }[]).map((r) => r.user_id);
      setPeople(ids.map((id) => users.find((u) => u.id === id)).filter((u): u is Profile => !!u));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [postId, type]);
  return (
    <Dialog open onClose={onClose} title={type === "likes" ? "いいねしたユーザー" : "リポストしたユーザー"}>
      {people === null ? (
        <Spinner className="py-10" />
      ) : people.length ? (
        <div className="py-1">
          {people.map((u) => (
            <UserRow key={u.id} user={u} showBio={false} onNavigate={onClose} />
          ))}
        </div>
      ) : (
        <p className="px-6 py-12 text-center text-sm text-muted-foreground">まだありません。</p>
      )}
    </Dialog>
  );
}

/* ---------------------------------------------------------------- Actions */
export function PostActions({ post, large }: { post: Post; large?: boolean }) {
  const { toggleReaction, openCompose, toast } = useApp();
  const [popKey, setPopKey] = useState(0);
  const base = cn(
    "group inline-flex items-center gap-1.5 rounded-full px-2.5 text-[13px] font-medium text-muted-foreground transition-colors",
    large ? "h-11" : "h-9",
  );
  const icon = large ? "h-[22px] w-[22px]" : "h-[18px] w-[18px]";
  return (
    <div className={cn("flex items-center justify-between", large ? "px-1 py-1" : "-ml-2.5 max-w-md")}>
      <button type="button" className={cn(base, "hover:bg-accent hover:text-link")} aria-label={`返信 ${post.replies}件`} onClick={() => openCompose({ replyTo: post.id })}>
        <MessageCircle className={icon} aria-hidden />
        {post.replies ? <span className="tabular-nums">{short(post.replies)}</span> : null}
      </button>
      <button
        type="button"
        className={cn(base, "hover:bg-repost/10 hover:text-repost", post.reposted && "text-repost")}
        aria-label={`リポスト ${post.reposts}件`}
        aria-pressed={post.reposted}
        onClick={() => toggleReaction(post.id, "reposted")}
      >
        <Repeat2 className={cn(icon, post.reposted && "stroke-[2.6]")} aria-hidden />
        {post.reposts ? <span className="tabular-nums">{short(post.reposts)}</span> : null}
      </button>
      <button
        type="button"
        className={cn(base, "hover:bg-like/10 hover:text-like", post.liked && "text-like")}
        aria-label={`いいね ${post.likes}件`}
        aria-pressed={post.liked}
        onClick={() => {
          if (!post.liked) setPopKey((k) => k + 1);
          toggleReaction(post.id, "liked");
        }}
      >
        <Heart key={popKey} className={cn(icon, post.liked && "heart-pop fill-current")} aria-hidden />
        {post.likes ? <span className="tabular-nums">{short(post.likes)}</span> : null}
      </button>
      <span className={cn(base, "cursor-default")} title="表示回数" aria-label={`表示回数 ${post.views}回`}>
        <BarChart3 className={icon} aria-hidden />
        <span className="tabular-nums">{short(post.views)}</span>
      </span>
      <div className="flex items-center">
        <button
          type="button"
          className={cn(base, "px-2 hover:bg-accent hover:text-link", post.bookmarked && "text-link")}
          aria-label="ブックマーク"
          aria-pressed={post.bookmarked}
          onClick={() => toggleReaction(post.id, "bookmarked")}
        >
          <Bookmark className={cn(icon, post.bookmarked && "fill-current")} aria-hidden />
        </button>
        <button type="button" className={cn(base, "px-2 hover:bg-accent hover:text-link")} aria-label="リンクをコピー" onClick={() => copyPostLink(post.id, toast)}>
          <Share className={icon} aria-hidden />
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Post card */
export function PostCard({ post, variant = "feed", thread }: { post: Post; variant?: "feed" | "detail"; thread?: "above" }) {
  const router = useRouter();
  const { userById, posts } = useApp();
  const [engagement, setEngagement] = useState<"likes" | "reposts" | null>(null);
  const author = userById(post.userId);
  const parent = post.replyTo ? posts[post.replyTo] : null;
  const parentUser = parent ? userById(parent.userId) : null;

  function onCardClick(e: MouseEvent<HTMLElement>) {
    if (!e.currentTarget.contains(e.target as Node)) return; // portal 内のクリックは無視
    if ((e.target as HTMLElement).closest("a,button,input,textarea,select,[role='button']")) return;
    if (window.getSelection()?.toString()) return;
    router.push(`/post/${post.id}`);
  }

  if (variant === "detail") {
    return (
      <article className="border-b px-4 pb-1 pt-4" aria-label={`${author.name}のポスト`}>
        <div className="flex items-center gap-3">
          <Link href={`/u/${author.handle}`} aria-label={`${author.name}のプロフィール`}>
            <Avatar user={author} />
          </Link>
          <div className="min-w-0 flex-1 leading-tight">
            <Link href={`/u/${author.handle}`} className="flex items-center gap-1 font-bold hover:underline">
              <span className="truncate">{author.name}</span>
              {author.verified ? <VerifiedBadge /> : null}
            </Link>
            <span className="text-sm text-muted-foreground">@{author.handle}</span>
          </div>
          <PostMenu post={post} onDeleted={() => router.back()} />
        </div>
        {parentUser ? (
          <p className="mt-3 text-sm text-muted-foreground">
            返信先: <Link href={`/u/${parentUser.handle}`} className="text-link hover:underline">@{parentUser.handle}</Link>
          </p>
        ) : null}
        <RichText text={post.text} className="mt-3 text-xl leading-relaxed" />
        <PostMedia post={post} />
        <p className="mt-4 text-sm text-muted-foreground">{fullDate(post.createdAt)}</p>
        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 border-y py-3 text-sm text-muted-foreground">
          <span>
            <strong className="text-foreground">{short(post.views)}</strong> 件の表示
          </span>
          <button type="button" className="hover:underline" onClick={() => setEngagement("reposts")}>
            <strong className="text-foreground">{short(post.reposts)}</strong> リポスト
          </button>
          <button type="button" className="hover:underline" onClick={() => setEngagement("likes")}>
            <strong className="text-foreground">{short(post.likes)}</strong> いいね
          </button>
        </div>
        <PostActions post={post} large />
        {engagement ? <EngagementDialog postId={post.id} type={engagement} onClose={() => setEngagement(null)} /> : null}
      </article>
    );
  }

  return (
    <article
      onClick={onCardClick}
      className="relative flex cursor-pointer gap-3 border-b px-4 py-3.5 transition-colors hover:bg-muted/40"
      aria-label={`${author.name}のポスト`}
    >
      <div className="flex flex-col items-center">
        <Link href={`/u/${author.handle}`} aria-label={`${author.name}のプロフィール`}>
          <Avatar user={author} />
        </Link>
        {thread === "above" ? <span className="mt-1 w-0.5 flex-1 rounded-full bg-border" aria-hidden /> : null}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[15px] leading-tight">
          <Link href={`/u/${author.handle}`} className="flex min-w-0 items-center gap-1 font-bold hover:underline">
            <span className="truncate">{author.name}</span>
            {author.verified ? <VerifiedBadge /> : null}
          </Link>
          <Link href={`/u/${author.handle}`} className="hidden min-w-0 truncate text-muted-foreground sm:block">
            @{author.handle}
          </Link>
          <span className="text-muted-foreground" aria-hidden>
            ·
          </span>
          <Link href={`/post/${post.id}`} className="shrink-0 text-muted-foreground hover:underline" title={fullDate(post.createdAt)}>
            {timeAgo(post.createdAt)}
          </Link>
          <span className="ml-auto">
            <PostMenu post={post} />
          </span>
        </div>
        {parentUser ? (
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            返信先: <Link href={`/u/${parentUser.handle}`} className="text-link hover:underline">@{parentUser.handle}</Link>
          </p>
        ) : post.replyTo ? (
          <p className="mt-0.5 text-[13px] text-muted-foreground">返信</p>
        ) : null}
        <RichText text={post.text} className="mt-1 text-[15px] leading-relaxed" />
        <PostMedia post={post} />
        <div className="mt-2">
          <PostActions post={post} />
        </div>
      </div>
    </article>
  );
}
