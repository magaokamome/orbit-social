"use client";

import Link from "@/lib/Link";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useApp } from "./app-context";
import { Avatar, Button, VerifiedBadge } from "./ui";

export function FollowButton({ userId, className, size = "sm" }: { userId: string; className?: string; size?: "sm" | "md" }) {
  const { following, follow, meId, userById } = useApp();
  if (userId === meId) return null;
  const active = following.includes(userId);
  const name = userById(userId).name;
  return (
    <Button
      variant={active ? "outline" : "secondary"}
      size={size}
      onClick={() => follow(userId)}
      aria-pressed={active}
      aria-label={active ? `${name}のフォローを解除` : `${name}をフォロー`}
      className={cn(active && "hover:border-destructive hover:text-destructive", className)}
    >
      {active ? "フォロー中" : "フォロー"}
    </Button>
  );
}

export function UserRow({ user, showBio = true, action = "follow", onNavigate }: { user: Profile; showBio?: boolean; action?: "follow" | "none" | React.ReactNode; onNavigate?: () => void }) {
  return (
    <div className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/50">
      <Link href={`/u/${user.handle}`} onClick={onNavigate} className="shrink-0" aria-label={`${user.name}のプロフィール`}>
        <Avatar user={user} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/u/${user.handle}`} onClick={onNavigate} className="flex min-w-0 items-center gap-1 font-semibold hover:underline">
          <span className="truncate">{user.name}</span>
          {user.verified ? <VerifiedBadge /> : null}
        </Link>
        <p className="truncate text-sm text-muted-foreground">@{user.handle}</p>
        {showBio && user.bio ? <p className="mt-1 line-clamp-2 text-sm">{user.bio}</p> : null}
      </div>
      {action === "follow" ? <FollowButton userId={user.id} /> : action === "none" ? null : action}
    </div>
  );
}
