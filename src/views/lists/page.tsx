"use client";

import { useState } from "react";
import Link from "@/lib/Link";
import { ChevronRight, List, Plus } from "lucide-react";
import { useApp } from "@/components/app-context";
import { ListFormDialog } from "@/components/ListFormDialog";
import { Badge, Button, EmptyState, PageHeader } from "@/components/ui";

export default function ListsPage() {
  const { lists, authUser, meId, openAuth } = useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const mine = lists.filter((l) => l.ownerId === meId);
  const others = lists.filter((l) => l.ownerId !== meId);

  const row = (l: (typeof lists)[number]) => (
    <li key={l.id}>
      <Link href={`/lists/${l.id}`} className="flex items-center gap-3 border-b px-4 py-4 transition-colors hover:bg-muted/50">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <List className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <strong className="truncate">{l.name}</strong>
            {l.ownerId === meId ? <Badge tone="primary">自分のリスト</Badge> : null}
          </span>
          <span className="block truncate text-sm text-muted-foreground">
            {l.description ? `${l.description} · ` : ""}
            {l.members.length}人
          </span>
        </span>
        <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );

  return (
    <>
      <PageHeader
        title="リスト"
        right={
          <Button variant="secondary" size="sm" onClick={() => (authUser ? setCreateOpen(true) : openAuth("signin"))}>
            <Plus className="h-4 w-4" aria-hidden />
            {authUser ? "新しいリスト" : "ログインして作成"}
          </Button>
        }
      />
      <div className="border-b px-4 py-4">
        <p className="text-sm text-muted-foreground">興味のあるアカウントをテーマごとに整理できます。</p>
      </div>
      {lists.length ? (
        <>
          {mine.length ? (
            <section aria-label="自分のリスト">
              <h2 className="bg-subtle px-4 py-2 text-xs font-bold text-muted-foreground">自分のリスト</h2>
              <ul>{mine.map(row)}</ul>
            </section>
          ) : null}
          {others.length ? (
            <section aria-label="公開リスト">
              <h2 className="bg-subtle px-4 py-2 text-xs font-bold text-muted-foreground">みんなのリスト</h2>
              <ul>{others.map(row)}</ul>
            </section>
          ) : null}
        </>
      ) : (
        <EmptyState icon={<List className="h-7 w-7" aria-hidden />} title="リストはまだありません" description="気になるアカウントをテーマごとに整理できます。" />
      )}
      {createOpen ? <ListFormDialog onClose={() => setCreateOpen(false)} /> : null}
    </>
  );
}
