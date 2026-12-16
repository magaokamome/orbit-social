"use client";

import { useEffect, useState } from "react";
import Link from "@/lib/Link";
import { useParams } from "@/lib/router";
import { Navigate } from "react-router-dom";
import { UsersRound } from "lucide-react";
import { useApp } from "@/components/app-context";
import { EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { UserRow } from "@/components/UserRow";
import { supabase, supaMessage } from "@/lib/supabase";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function ConnectionsPage() {
  const { handle, kind } = useParams<{ handle: string; kind: string }>();
  const { ready, userByHandle, users, version } = useApp();
  const [people, setPeople] = useState<Profile[] | null>(null);
  const [error, setError] = useState("");
  const [nonce, setNonce] = useState(0);
  const profile = userByHandle(decodeURIComponent(handle));
  const following = kind === "following";
  const valid = kind === "following" || kind === "followers";
  const pid = profile?.id;

  useEffect(() => {
    if (!pid || !valid) return;
    let alive = true;
    (async () => {
      const res = await supabase
        .from("follows")
        .select("follower_id,following_id")
        .eq(following ? "follower_id" : "following_id", pid)
        .limit(200);
      if (!alive) return;
      if (res.error) {
        setError(supaMessage(res.error));
        setPeople([]);
        return;
      }
      setError("");
      const ids = ((res.data || []) as { follower_id: string; following_id: string }[]).map((x) => (following ? x.following_id : x.follower_id));
      setPeople(ids.map((id) => users.find((u) => u.id === id)).filter((u): u is Profile => !!u));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pid, following, valid, version, nonce, users.length]);

  if (!valid) return <Navigate to="/" replace />;
  if (!ready) return <PageHeader title="フォロー" back />;
  if (!profile) {
    return (
      <>
        <PageHeader title="フォロー" back />
        <EmptyState title="このアカウントは存在しません" />
      </>
    );
  }
  const base = `/u/${profile.handle}`;
  const tabClass = (active: boolean) =>
    cn("relative flex-1 px-3 py-3.5 text-center text-sm font-semibold transition-colors hover:bg-muted/70", active ? "text-foreground" : "text-muted-foreground");

  return (
    <>
      <PageHeader title={profile.name} subtitle={`@${profile.handle}`} back={base} />
      <nav className="flex border-b" aria-label="フォロー関係">
        <Link href={`${base}/followers`} className={tabClass(!following)} aria-current={!following ? "page" : undefined}>
          フォロワー
          {!following ? <span className="absolute inset-x-6 bottom-0 h-1 rounded-full bg-primary" /> : null}
        </Link>
        <Link href={`${base}/following`} className={tabClass(following)} aria-current={following ? "page" : undefined}>
          フォロー中
          {following ? <span className="absolute inset-x-6 bottom-0 h-1 rounded-full bg-primary" /> : null}
        </Link>
      </nav>
      {people === null ? (
        <Spinner className="py-12" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => setNonce((n) => n + 1)} />
      ) : people.length ? (
        people.map((u) => <UserRow key={u.id} user={u} />)
      ) : (
        <EmptyState icon={<UsersRound className="h-7 w-7" aria-hidden />} title={following ? "フォロー中のアカウントはありません" : "フォロワーはまだいません"} />
      )}
    </>
  );
}
