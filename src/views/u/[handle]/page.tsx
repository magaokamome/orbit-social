"use client";

import { useState } from "react";
import Link from "@/lib/Link";
import { useParams, useRouter } from "@/lib/router";
import { CalendarDays, Heart, Image as ImageIcon, LinkIcon, Mail, MapPin, MessageCircle, UserX } from "lucide-react";
import { useApp } from "@/components/app-context";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { FeedList } from "@/components/Feed";
import { queryLoader, useFeed, type FeedLoader } from "@/components/hooks";
import { Avatar, Button, EmptyState, LinkButton, PageHeader, PostSkeleton, Tabs, VerifiedBadge } from "@/components/ui";
import { FollowButton } from "@/components/UserRow";
import { fetchPostsByIds } from "@/lib/data";
import { supabase } from "@/lib/supabase";
import { monthYear, safeExternalUrl, safeImageUrl, short } from "@/lib/utils";

type Tab = "posts" | "replies" | "media" | "likes";

export default function ProfilePage() {
  const { handle } = useParams<{ handle: string }>();
  const router = useRouter();
  const { ready, userByHandle, meId, authUser, startConversation, openAuth } = useApp();
  const [tab, setTab] = useState<Tab>("posts");
  const [editOpen, setEditOpen] = useState(false);
  const [msgBusy, setMsgBusy] = useState(false);
  const profile = userByHandle(decodeURIComponent(handle));
  const pid = profile?.id ?? "";

  const loader: FeedLoader | null = !profile
    ? null
    : tab === "likes"
      ? async (viewerId) => {
          const liked = await supabase.from("post_likes").select("post_id,created_at").eq("user_id", pid).order("created_at", { ascending: false }).limit(100);
          if (liked.error) throw liked.error;
          const ids = [...new Set(((liked.data || []) as { post_id: string }[]).map((x) => x.post_id))];
          return { posts: await fetchPostsByIds(viewerId, ids), hasMore: false, cursor: null };
        }
      : tab === "replies"
        ? queryLoader((q) => q.eq("author_id", pid).not("reply_to", "is", null))
        : tab === "media"
          ? queryLoader((q) => q.eq("author_id", pid).is("reply_to", null).neq("media_urls", "{}"))
          : queryLoader((q) => q.eq("author_id", pid).is("reply_to", null));
  const feed = useFeed(`profile:${pid}:${tab}`, loader);

  if (!ready) {
    return (
      <>
        <PageHeader title="プロフィール" back />
        <PostSkeleton count={3} />
      </>
    );
  }
  if (!profile) {
    return (
      <>
        <PageHeader title="プロフィール" back />
        <EmptyState
          icon={<UserX className="h-7 w-7" aria-hidden />}
          title="このアカウントは存在しません"
          description="ユーザー名をご確認ください。"
          action={<LinkButton href="/explore?tab=people">ユーザーを探す</LinkButton>}
        />
      </>
    );
  }

  const own = profile.id === meId;
  const cover = safeImageUrl(profile.coverUrl);
  const website = safeExternalUrl(profile.website);
  const base = `/u/${profile.handle}`;

  async function onMessage() {
    if (!authUser) {
      openAuth("signin");
      return;
    }
    setMsgBusy(true);
    const id = await startConversation(pid);
    setMsgBusy(false);
    if (id) router.push(`/messages?c=${id}`);
  }

  return (
    <>
      <PageHeader title={profile.name} subtitle={`@${profile.handle}`} back />
      <div className="h-32 w-full overflow-hidden bg-gradient-brand sm:h-44">
        {cover ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={cover} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
        ) : null}
      </div>
      <section className="px-4 pb-4" aria-label="プロフィール情報">
        <div className="flex items-end justify-between">
          <Avatar user={profile} size="xl" className="-mt-14 border-4 border-background sm:-mt-16" />
          <div className="flex items-center gap-2 pt-3">
            {own ? (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                プロフィールを編集
              </Button>
            ) : (
              <>
                <Button variant="outline" size="icon" aria-label={`${profile.name}にメッセージ`} onClick={onMessage} loading={msgBusy}>
                  {msgBusy ? null : <Mail className="h-[18px] w-[18px]" aria-hidden />}
                </Button>
                <FollowButton userId={profile.id} size="md" />
              </>
            )}
          </div>
        </div>
        <h2 className="mt-3 flex items-center gap-1.5 text-2xl font-extrabold leading-tight tracking-tight">
          {profile.name}
          {profile.verified ? <VerifiedBadge /> : null}
        </h2>
        <p className="text-muted-foreground">@{profile.handle}</p>
        {profile.bio ? <p className="mt-3 whitespace-pre-wrap break-words">{profile.bio}</p> : null}
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {profile.location ? (
            <li className="flex items-center gap-1">
              <MapPin className="h-4 w-4" aria-hidden />
              {profile.location}
            </li>
          ) : null}
          {profile.website ? (
            <li className="flex items-center gap-1">
              <LinkIcon className="h-4 w-4" aria-hidden />
              {website ? (
                <a href={website} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">
                  {profile.website}
                </a>
              ) : (
                profile.website
              )}
            </li>
          ) : null}
          <li className="flex items-center gap-1">
            <CalendarDays className="h-4 w-4" aria-hidden />
            {monthYear(profile.createdAt)}から利用
          </li>
        </ul>
        <p className="mt-3 flex gap-5 text-sm">
          <Link href={`${base}/following`} className="hover:underline">
            <strong>{short(profile.following)}</strong> <span className="text-muted-foreground">フォロー中</span>
          </Link>
          <Link href={`${base}/followers`} className="hover:underline">
            <strong>{short(profile.followers)}</strong> <span className="text-muted-foreground">フォロワー</span>
          </Link>
        </p>
      </section>
      <div className="sticky top-14 z-10 backdrop-blur-xl">
        <Tabs
          label="プロフィールの表示"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "posts", label: "ポスト" },
            { id: "replies", label: "返信" },
            { id: "media", label: "メディア" },
            { id: "likes", label: "いいね" },
          ]}
        />
      </div>
      <FeedList
        feed={feed}
        emptyIcon={tab === "likes" ? <Heart className="h-7 w-7" aria-hidden /> : tab === "media" ? <ImageIcon className="h-7 w-7" aria-hidden /> : <MessageCircle className="h-7 w-7" aria-hidden />}
        emptyTitle={tab === "likes" ? "いいねしたポストはありません" : tab === "media" ? "メディアのポストはありません" : tab === "replies" ? "返信はまだありません" : "ポストはまだありません"}
        emptyDescription={own && tab === "posts" ? "最初のポストを共有してみましょう。" : " "}
      />
      {own && editOpen ? <EditProfileDialog open onClose={() => setEditOpen(false)} /> : null}
    </>
  );
}
