"use client";

import { useState } from "react";
import { useParams, useRouter } from "@/lib/router";
import { List, Pencil, Trash2, UserPlus } from "lucide-react";
import { useApp } from "@/components/app-context";
import { FeedList } from "@/components/Feed";
import { queryLoader, useFeed } from "@/components/hooks";
import { ListFormDialog } from "@/components/ListFormDialog";
import { Badge, Button, Dialog, EmptyState, LinkButton, PageHeader, Select, Tabs } from "@/components/ui";
import { UserRow } from "@/components/UserRow";

export default function ListDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { lists, ready, meId, authUser, userById, users, setListMember, deleteList } = useApp();
  const [tab, setTab] = useState<"members" | "posts">("members");
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [candidate, setCandidate] = useState("");
  const [busy, setBusy] = useState(false);

  const list = lists.find((l) => l.id === id);
  const memberKey = list?.members.join(",") ?? "";
  const feed = useFeed(`list:${id}:${memberKey}`, tab === "posts" && list && list.members.length ? queryLoader((q) => q.in("author_id", list.members).is("reply_to", null)) : null);

  if (!ready) return <PageHeader title="リスト" back="/lists" />;
  if (!list) {
    return (
      <>
        <PageHeader title="リスト" back="/lists" />
        <EmptyState icon={<List className="h-7 w-7" aria-hidden />} title="リストが見つかりません" description="削除されたか、公開されていない可能性があります。" action={<LinkButton href="/lists">リスト一覧へ</LinkButton>} />
      </>
    );
  }
  const canManage = !!authUser && list.ownerId === meId;
  const addable = users.filter((u) => u.id !== meId && !list.members.includes(u.id));
  const owner = userById(list.ownerId);

  return (
    <>
      <PageHeader
        title={list.name}
        subtitle={`${list.members.length}人のメンバー`}
        back="/lists"
        right={
          canManage ? (
            <div className="flex">
              <Button variant="ghost" size="icon" aria-label="リストを編集" onClick={() => setEditOpen(true)}>
                <Pencil className="h-[18px] w-[18px]" aria-hidden />
              </Button>
              <Button variant="ghost" size="icon" aria-label="リストを削除" className="text-destructive" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-[18px] w-[18px]" aria-hidden />
              </Button>
            </div>
          ) : null
        }
      />
      <div className="space-y-1 border-b px-4 py-4">
        {list.description ? <p>{list.description}</p> : <p className="text-muted-foreground">説明はありません。</p>}
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          作成者: {owner.name} {canManage ? <Badge tone="primary">自分のリスト</Badge> : null}
        </p>
      </div>
      <Tabs
        label="リストの表示"
        value={tab}
        onChange={setTab}
        tabs={[
          { id: "members", label: "メンバー" },
          { id: "posts", label: "ポスト" },
        ]}
      />
      {tab === "members" ? (
        <>
          {canManage ? (
            <div className="flex items-end gap-2 border-b p-4">
              <label className="min-w-0 flex-1">
                <span className="mb-1.5 block text-[13px] font-semibold">メンバーを追加</span>
                <Select value={candidate} onChange={(e) => setCandidate(e.target.value)} disabled={!addable.length}>
                  <option value="">{addable.length ? "ユーザーを選択" : "追加できるユーザーがいません"}</option>
                  {addable.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}（@{u.handle}）
                    </option>
                  ))}
                </Select>
              </label>
              <Button
                disabled={!candidate}
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  const ok = await setListMember(list.id, candidate, true);
                  setBusy(false);
                  if (ok) setCandidate("");
                }}
              >
                <UserPlus className="h-4 w-4" aria-hidden />
                追加
              </Button>
            </div>
          ) : null}
          {list.members.length ? (
            list.members.map((uid) => (
              <UserRow
                key={uid}
                user={userById(uid)}
                action={
                  canManage ? (
                    <Button variant="outline" size="sm" onClick={() => setListMember(list.id, uid, false)} aria-label={`${userById(uid).name}をリストから削除`}>
                      削除
                    </Button>
                  ) : (
                    "follow"
                  )
                }
              />
            ))
          ) : (
            <EmptyState title="メンバーがいません" description={canManage ? "上のフォームからアカウントを追加しましょう。" : undefined} />
          )}
        </>
      ) : list.members.length ? (
        <FeedList feed={feed} emptyTitle="ポストはまだありません" emptyDescription="メンバーがポストすると、ここに表示されます。" />
      ) : (
        <EmptyState title="メンバーがいません" description="メンバーを追加すると、そのポストがここに並びます。" />
      )}

      {editOpen ? <ListFormDialog list={list} onClose={() => setEditOpen(false)} /> : null}
      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="リストを削除" size="sm">
        <div className="space-y-4 p-5">
          <p className="text-sm text-muted-foreground">「{list.name}」を削除しますか？この操作は取り消せません。</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              キャンセル
            </Button>
            <Button
              variant="destructive"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                const ok = await deleteList(list.id);
                setBusy(false);
                if (ok) router.push("/lists");
              }}
            >
              削除する
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
