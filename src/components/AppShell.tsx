"use client";

import Link from "@/lib/Link";
import { usePathname, useRouter } from "@/lib/router";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  Bell,
  Bookmark,
  CodeXml,
  Home,
  List,
  LogIn,
  Mail,
  MoreHorizontal,
  PenLine,
  Search,
  Settings,
  User,
} from "lucide-react";
import { cn, short } from "@/lib/utils";
import { useApp } from "./app-context";
import { Avatar, Brand, Button, Card, Dialog, LimeMark, VerifiedBadge } from "./ui";
import { FollowButton } from "./UserRow";

export const LEGAL_LINKS = [
  { href: "/terms", label: "利用規約" },
  { href: "/privacy", label: "プライバシー" },
  { href: "/cookies", label: "Cookie" },
  { href: "/accessibility", label: "アクセシビリティ" },
  { href: "/about", label: "Lime2について" },
];

function useNavItems() {
  const { me, unreadCount } = useApp();
  return [
    { href: "/", label: "ホーム", icon: Home, exact: true },
    { href: "/explore", label: "話題を検索", icon: Search },
    { href: "/notifications", label: "通知", icon: Bell, badge: unreadCount },
    { href: "/messages", label: "メッセージ", icon: Mail },
    { href: "/bookmarks", label: "ブックマーク", icon: Bookmark },
    { href: "/lists", label: "リスト", icon: List },
    { href: "/code", label: "コード", icon: CodeXml },
    { href: me ? `/u/${me.handle}` : "/settings", label: "プロフィール", icon: User, profile: true },
    { href: "/settings", label: "設定", icon: Settings },
  ];
}

function isActive(pathname: string, item: { href: string; exact?: boolean; profile?: boolean }, meHandle?: string) {
  if (item.exact) return pathname === item.href;
  if (item.profile) return !!meHandle && pathname.startsWith(`/u/${meHandle}`);
  if (item.href === "/settings") return pathname.startsWith("/settings");
  return pathname === item.href || pathname.startsWith(item.href + "/");
}

/* ------------------------------------------------------------ Account menu */
function AccountMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, authUser, signOut, openAuth } = useApp();
  const router = useRouter();
  return (
    <Dialog open={open} onClose={onClose} title="アカウント" size="sm">
      {authUser && me ? (
        <div className="p-3">
          <div className="flex items-center gap-3 rounded-xl p-3">
            <Avatar user={me} size="md" />
            <div className="min-w-0">
              <p className="flex items-center gap-1 truncate font-bold">
                {me.name}
                {me.verified ? <VerifiedBadge /> : null}
              </p>
              <p className="truncate text-sm text-muted-foreground">@{me.handle}</p>
            </div>
          </div>
          <div className="mt-1 grid gap-1">
            <Button
              variant="ghost"
              className="justify-start"
              onClick={() => {
                onClose();
                router.push(`/u/${me.handle}`);
              }}
            >
              <User className="h-5 w-5" aria-hidden />
              プロフィールを見る
            </Button>
            <Button
              variant="ghost"
              className="justify-start"
              onClick={() => {
                onClose();
                router.push("/settings");
              }}
            >
              <Settings className="h-5 w-5" aria-hidden />
              アカウント設定
            </Button>
            <Button
              variant="outline"
              className="mt-2"
              onClick={async () => {
                onClose();
                await signOut();
              }}
            >
              ログアウト
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-2 p-5">
          <Button
            className="w-full"
            size="lg"
            onClick={() => {
              onClose();
              openAuth("signin");
            }}
          >
            ログイン
          </Button>
          <Button
            className="w-full"
            variant="outline"
            size="lg"
            onClick={() => {
              onClose();
              openAuth("signup");
            }}
          >
            新規登録
          </Button>
        </div>
      )}
    </Dialog>
  );
}

/* ------------------------------------------------------------ Left nav */
function LeftNav({ compact = false }: { compact?: boolean }) {
  const pathname = usePathname();
  const items = useNavItems();
  const { me, authUser, openCompose, openAuth, ready } = useApp();
  const [accountOpen, setAccountOpen] = useState(false);
  const wide = !compact;
  return (
    <aside className={cn("sticky top-0 hidden h-dvh w-[4.75rem] shrink-0 flex-col px-2 py-3 sm:flex", !compact && "xl:w-64 xl:px-3")} aria-label="メインナビゲーション">
      <Link href="/" className={cn("mb-2 flex h-12 items-center gap-2.5 rounded-full px-2.5 transition-colors hover:bg-muted", wide && "xl:px-3")} aria-label="Lime2 ホーム">
        <Brand showName={false} className={wide ? "xl:hidden" : ""} />
        {wide ? <Brand className="hidden xl:inline-flex" /> : null}
      </Link>
      <nav className="flex flex-col gap-0.5">
        {items.map((item) => {
          const active = isActive(pathname, item, me?.handle);
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={active ? "page" : undefined}
              aria-label={item.label}
              className={cn(
                "relative flex h-12 items-center justify-center gap-4 rounded-full px-3 text-[17px] transition-colors hover:bg-muted",
                wide && "xl:justify-start xl:px-4",
                active ? "font-bold" : "font-medium text-foreground/85",
              )}
            >
              <span className="relative">
                <Icon className={cn("h-6 w-6", active && "stroke-[2.5]")} aria-hidden />
                {item.badge ? (
                  <span className="absolute -right-2 -top-1.5 min-w-[1.1rem] rounded-full bg-primary px-1 text-center text-[10px] font-bold leading-[1.1rem] text-primary-foreground">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                ) : null}
              </span>
              {wide ? <span className="hidden xl:inline">{item.label}</span> : null}
            </Link>
          );
        })}
      </nav>
      <Button size="lg" className={cn("mt-4 hidden w-full", wide && "xl:inline-flex")} onClick={() => openCompose()}>
        ポストする
      </Button>
      <Button size="icon" className={cn("mx-auto mt-4 h-12 w-12", wide && "xl:hidden")} onClick={() => openCompose()} aria-label="ポストする">
        <PenLine className="h-5 w-5" aria-hidden />
      </Button>

      <div className="mt-auto">
        {ready && !authUser ? (
          <div className="space-y-2">
            <Button className={cn("hidden w-full", wide && "xl:inline-flex")} variant="outline" onClick={() => openAuth("signin")}>
              ログイン
            </Button>
            <Button className={cn("hidden w-full", wide && "xl:inline-flex")} variant="secondary" onClick={() => openAuth("signup")}>
              新規登録
            </Button>
            <Button className={cn("mx-auto", wide && "xl:hidden")} size="icon" variant="outline" onClick={() => openAuth("signin")} aria-label="ログイン">
              <LogIn className="h-5 w-5" aria-hidden />
            </Button>
          </div>
        ) : authUser ? (
          <button
            type="button"
            onClick={() => setAccountOpen(true)}
            aria-haspopup="dialog"
            aria-label="アカウントメニュー"
            className="flex w-full items-center gap-3 rounded-full p-2 text-left transition-colors hover:bg-muted"
          >
            <Avatar user={me} size="sm" />
            <span className={cn("hidden min-w-0 flex-1", wide && "xl:block")}>
              <span className="block truncate text-sm font-bold leading-tight">{me?.name}</span>
              <span className="block truncate text-[13px] text-muted-foreground">@{me?.handle}</span>
            </span>
            <MoreHorizontal className={cn("mr-1 hidden h-5 w-5 text-muted-foreground", wide && "xl:block")} aria-hidden />
          </button>
        ) : null}
      </div>
      <AccountMenu open={accountOpen} onClose={() => setAccountOpen(false)} />
    </aside>
  );
}

/* ------------------------------------------------------------ Right rail */
export function TrendList({ limit, onPick }: { limit?: number; onPick?: () => void }) {
  const { trends } = useApp();
  const list = typeof limit === "number" ? trends.slice(0, limit) : trends;
  if (!list.length) return <p className="px-4 py-4 text-sm text-muted-foreground">表示できるトレンドはありません。</p>;
  return (
    <ul>
      {list.map((t, i) => (
        <li key={t.keyword}>
          <Link
            href={`/explore?q=${encodeURIComponent(t.keyword)}`}
            onClick={onPick}
            className="block px-4 py-2.5 transition-colors hover:bg-muted/60"
            aria-label={`${t.keyword}で検索（${i + 1}位）`}
          >
            <span className="block text-xs text-muted-foreground">
              {i + 1} · {t.category} · トレンド
            </span>
            <span className="block font-bold">{t.keyword}</span>
            <span className="block text-xs text-muted-foreground">{short(t.count)}件の投稿</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function RightRail() {
  const router = useRouter();
  const { users, meId, following, mutedIds, authUser, openAuth, ready } = useApp();
  const [q, setQ] = useState("");
  const suggestions = users.filter((u) => u.id !== meId && !following.includes(u.id) && !mutedIds.includes(u.id)).slice(0, 3);
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    router.push(`/explore?q=${encodeURIComponent(q.trim())}`);
  }
  return (
    <aside className="sticky top-0 hidden h-dvh w-[21rem] shrink-0 overflow-y-auto px-4 py-3 scrollbar-thin lg:block" aria-label="サイドバー">
      <form onSubmit={onSubmit} role="search" className="sticky top-0 z-10 -mx-1 bg-background px-1 pb-3">
        <label className="relative block">
          <span className="sr-only">キーワードを検索</span>
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="キーワードを検索"
            className="h-11 w-full rounded-full border border-transparent bg-muted pl-11 pr-4 text-sm placeholder:text-muted-foreground focus-visible:border-ring focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
          />
        </label>
      </form>

      {ready && !authUser ? (
        <Card className="bg-gradient-hero p-5">
          <h2 className="text-lg font-extrabold tracking-tight">Lime2に参加しよう</h2>
          <p className="mt-1 text-sm text-muted-foreground">ポストやいいね、フォローで、みんなの「いま」につながりましょう。</p>
          <div className="mt-4 flex gap-2">
            <Button size="sm" onClick={() => openAuth("signup")}>
              新規登録
            </Button>
            <Button size="sm" variant="outline" onClick={() => openAuth("signin")}>
              ログイン
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="mt-4">
        <h2 className="px-4 pb-1 pt-3.5 text-lg font-extrabold tracking-tight">いま話題のトピック</h2>
        <TrendList limit={5} />
        <Link href="/explore?tab=trending" className="block px-4 py-3 text-sm font-semibold text-link hover:bg-muted/60">
          さらに表示
        </Link>
      </Card>

      <Card className="mt-4">
        <h2 className="px-4 pb-1 pt-3.5 text-lg font-extrabold tracking-tight">おすすめユーザー</h2>
        {suggestions.length ? (
          suggestions.map((u) => (
            <div key={u.id} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-muted/60">
              <Link href={`/u/${u.handle}`} aria-label={`${u.name}のプロフィール`}>
                <Avatar user={u} size="sm" />
              </Link>
              <Link href={`/u/${u.handle}`} className="min-w-0 flex-1 leading-tight">
                <span className="flex items-center gap-1 truncate font-bold hover:underline">
                  <span className="truncate">{u.name}</span>
                  {u.verified ? <VerifiedBadge /> : null}
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">@{u.handle}</span>
              </Link>
              <FollowButton userId={u.id} />
            </div>
          ))
        ) : (
          <p className="px-4 py-4 text-sm text-muted-foreground">新しいおすすめはありません。</p>
        )}
        <Link href="/explore?tab=people" className="block px-4 py-3 text-sm font-semibold text-link hover:bg-muted/60">
          もっと見る
        </Link>
      </Card>

      <footer className="px-2 pb-6 pt-4 text-xs leading-6 text-muted-foreground">
        <nav aria-label="サービス情報" className="flex flex-wrap gap-x-3">
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:underline">
              {l.label}
            </Link>
          ))}
        </nav>
        <p className="mt-1">© 2026 Lime2</p>
      </footer>
    </aside>
  );
}

/* ------------------------------------------------------------ Mobile */
function MobileNav() {
  const pathname = usePathname();
  const items = useNavItems();
  const { me, authUser, openAuth, signOut } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);
  const bottom = items.slice(0, 4);
  const moreActive = ["/bookmarks", "/lists", "/code", "/settings", "/terms", "/privacy", "/cookies", "/accessibility", "/about"].some((p) => pathname.startsWith(p)) || (!!me && pathname.startsWith(`/u/${me.handle}`));
  const row = "flex items-center gap-3 rounded-xl px-4 py-3 text-[15px] font-semibold transition-colors hover:bg-muted";
  return (
    <>
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 flex border-t bg-background/90 backdrop-blur-xl sm:hidden" aria-label="モバイルナビゲーション">
        {bottom.map((item) => {
          const active = isActive(pathname, item, me?.handle);
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={cn("relative flex h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-semibold transition-colors", active ? "text-foreground" : "text-muted-foreground")}
            >
              <span className="relative">
                <Icon className={cn("h-6 w-6", active && "stroke-[2.6]")} aria-hidden />
                {item.badge ? <span className="absolute -right-2 -top-1 min-w-4 rounded-full bg-primary px-1 text-center text-[10px] font-bold leading-4 text-primary-foreground">{item.badge > 99 ? "99+" : item.badge}</span> : null}
              </span>
              {active ? <span className="absolute top-0 h-0.5 w-8 rounded-full bg-primary" aria-hidden /> : null}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          aria-label="その他"
          aria-haspopup="dialog"
          className={cn("flex h-14 flex-1 flex-col items-center justify-center", moreActive ? "text-foreground" : "text-muted-foreground")}
        >
          <MoreHorizontal className="h-6 w-6" aria-hidden />
        </button>
      </nav>

      <Dialog open={moreOpen} onClose={() => setMoreOpen(false)} title="その他">
        <div className="p-2">
          {authUser && me ? (
            <Link href={`/u/${me.handle}`} onClick={() => setMoreOpen(false)} className="mb-1 flex items-center gap-3 rounded-xl px-4 py-3 hover:bg-muted">
              <Avatar user={me} />
              <span className="min-w-0">
                <span className="block truncate font-bold">{me.name}</span>
                <span className="block truncate text-sm text-muted-foreground">@{me.handle}</span>
              </span>
            </Link>
          ) : null}
          {items.slice(4).map((item) => {
            if (item.profile && !me) return null;
            const Icon = item.icon;
            return (
              <Link key={item.label} href={item.href} onClick={() => setMoreOpen(false)} className={row}>
                <Icon className="h-5 w-5" aria-hidden />
                {item.label}
              </Link>
            );
          })}
          <p className="px-4 pb-1 pt-4 text-xs font-bold text-muted-foreground">サービス情報</p>
          {LEGAL_LINKS.map((l) => (
            <Link key={l.href} href={l.href} onClick={() => setMoreOpen(false)} className={cn(row, "py-2.5 font-medium")}>
              {l.label}
            </Link>
          ))}
          <div className="p-3">
            {authUser ? (
              <Button
                variant="outline"
                className="w-full"
                onClick={async () => {
                  setMoreOpen(false);
                  await signOut();
                }}
              >
                ログアウト
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setMoreOpen(false);
                    openAuth("signin");
                  }}
                >
                  ログイン
                </Button>
                <Button
                  onClick={() => {
                    setMoreOpen(false);
                    openAuth("signup");
                  }}
                >
                  新規登録
                </Button>
              </div>
            )}
          </div>
        </div>
      </Dialog>
    </>
  );
}

/* ------------------------------------------------------------ Shell */
export function AppShell({ children }: { children: ReactNode }) {
  const { openCompose } = useApp();
  const pathname = usePathname();
  const isCode = pathname === "/code" || pathname.startsWith("/code/");
  const hideFab = pathname.startsWith("/messages") || isCode;

  if (isCode) {
    return (
      <div className="flex h-dvh">
        <a href="#main" className="sr-only z-[70] rounded-full bg-secondary px-4 py-2 text-secondary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4">
          メインコンテンツへ移動
        </a>
        <LeftNav compact />
        <main id="main" className="h-dvh min-w-0 flex-1 border-l bg-background pb-14 sm:pb-0">
          {children}
        </main>
        <MobileNav />
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-[80rem] justify-center">
      <a href="#main" className="sr-only z-[70] rounded-full bg-secondary px-4 py-2 text-secondary-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4">
        メインコンテンツへ移動
      </a>
      <LeftNav />
      <main id="main" className="min-h-dvh w-full min-w-0 max-w-[38rem] border-x bg-background pb-16 sm:pb-0">
        {pathname === "/" ? (
          <header className="flex items-center justify-between border-b bg-background px-4 py-2 sm:hidden">
            <Link href="/" aria-label="Lime2 ホーム" className="inline-flex items-center gap-2">
              <LimeMark className="h-7 w-7" />
              <span className="text-lg font-extrabold tracking-tight">Lime2</span>
            </Link>
          </header>
        ) : null}
        {children}
      </main>
      <RightRail />
      <MobileNav />
      {!hideFab ? (
        <Button size="icon" className="fixed bottom-[4.5rem] right-4 z-30 h-14 w-14 shadow-pop sm:hidden" onClick={() => openCompose()} aria-label="ポストする">
          <PenLine className="h-6 w-6" aria-hidden />
        </Button>
      ) : null}
    </div>
  );
}
