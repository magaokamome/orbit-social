"use client";

import { useState, type ReactNode } from "react";
import Link from "@/lib/Link";
import { ChevronRight, LogOut, Settings, VolumeX } from "lucide-react";
import { useApp } from "@/components/app-context";
import { EditProfileDialog } from "@/components/EditProfileDialog";
import { LEGAL_LINKS } from "@/components/AppShell";
import { Avatar, Button, Card, EmptyState, PageHeader, VerifiedBadge } from "@/components/ui";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b px-4 py-5">
      <h2 className="mb-3 text-base font-extrabold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsPage() {
  const { authUser, me, ready, openAuth, signOut, mutedIds, userById, unmuteUser } = useApp();
  const [editOpen, setEditOpen] = useState(false);

  if (ready && !authUser) {
    return (
      <>
        <PageHeader title="設定" />
        <EmptyState
          icon={<Settings className="h-7 w-7" aria-hidden />}
          title="アカウント設定"
          description="Lime2にログインして、プロフィールやアカウントを管理できます。"
          action={
            <div className="flex gap-2">
              <Button onClick={() => openAuth("signin")}>ログイン</Button>
              <Button variant="outline" onClick={() => openAuth("signup")}>
                新規登録
              </Button>
            </div>
          }
        />
        <LegalLinks />
      </>
    );
  }

  return (
    <>
      <PageHeader title="設定" subtitle="アカウントとプロフィールを管理します" />
      {me ? (
        <Section title="プロフィール">
          <div className="flex items-center gap-3">
            <Avatar user={me} size="md" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1 truncate font-bold">
                {me.name}
                {me.verified ? <VerifiedBadge /> : null}
              </p>
              <p className="truncate text-sm text-muted-foreground">@{me.handle}</p>
            </div>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              編集
            </Button>
          </div>
        </Section>
      ) : null}
      <Section title="アカウント">
        <p className="text-sm text-muted-foreground">ログイン中のメールアドレス</p>
        <p className="mb-4 font-semibold">{authUser?.email}</p>
        <Button variant="outline" onClick={signOut}>
          <LogOut className="h-4 w-4" aria-hidden />
          ログアウト
        </Button>
      </Section>
      <Section title="ミュート中のアカウント">
        {mutedIds.length ? (
          <Card>
            <ul className="divide-y">
              {mutedIds.map((id) => {
                const u = userById(id);
                return (
                  <li key={id} className="flex items-center gap-3 px-4 py-3">
                    <Avatar user={u} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{u.name}</span>
                      <span className="block truncate text-sm text-muted-foreground">@{u.handle}</span>
                    </span>
                    <Button size="sm" variant="outline" onClick={() => unmuteUser(id)}>
                      ミュート解除
                    </Button>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <VolumeX className="h-4 w-4" aria-hidden />
            ミュート中のアカウントはありません。
          </p>
        )}
      </Section>
      <LegalLinks />
      {editOpen ? <EditProfileDialog open onClose={() => setEditOpen(false)} /> : null}
    </>
  );
}

function LegalLinks() {
  return (
    <Section title="サービス情報">
      <ul className="overflow-hidden rounded-2xl border">
        {LEGAL_LINKS.map((l) => (
          <li key={l.href} className="border-b last:border-b-0">
            <Link href={l.href} className="flex items-center justify-between px-4 py-3.5 font-medium transition-colors hover:bg-muted/60">
              {l.label}
              <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
