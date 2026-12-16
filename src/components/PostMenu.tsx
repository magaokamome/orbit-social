"use client";

import { useState } from "react";
import { Flag, Link2, MoreHorizontal, Pencil, Trash2, VolumeX } from "lucide-react";
import type { Post } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useApp } from "./app-context";
import { CharCount } from "./ComposeDialog";
import { Button, Dialog, Field, Select, Textarea } from "./ui";

export async function copyPostLink(id: string, toast: (m: string, t?: "default" | "error" | "success") => void) {
  const link = `${window.location.origin}/post/${id}`;
  try {
    await navigator.clipboard.writeText(link);
    toast("リンクをコピーしました", "success");
  } catch {
    toast(link);
  }
}

type Mode = null | "menu" | "edit" | "report" | "delete";

export function PostMenu({ post, onDeleted }: { post: Post; onDeleted?: () => void }) {
  const { meId, authUser, userById, toast, deletePost, editPost, reportPost, muteUser, requireAuth } = useApp();
  const [mode, setMode] = useState<Mode>(null);
  const [busy, setBusy] = useState(false);
  const [body, setBody] = useState(post.text);
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const own = !!authUser && post.userId === meId;
  const author = userById(post.userId);
  const close = () => setMode(null);

  const item = "flex w-full items-center gap-3 px-5 py-3.5 text-left text-[15px] font-semibold transition-colors hover:bg-muted";

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="その他の操作"
        aria-haspopup="dialog"
        onClick={() => {
          setBody(post.text);
          setMode("menu");
        }}
        className="-mr-1.5 text-muted-foreground"
      >
        <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden />
      </Button>

      <Dialog open={mode === "menu"} onClose={close} title="ポストのメニュー" size="sm">
        <div className="py-1">
          <button
            className={item}
            onClick={async () => {
              close();
              await copyPostLink(post.id, toast);
            }}
          >
            <Link2 className="h-5 w-5" aria-hidden />
            リンクをコピー
          </button>
          {own ? (
            <>
              <button className={item} onClick={() => setMode("edit")}>
                <Pencil className="h-5 w-5" aria-hidden />
                ポストを編集
              </button>
              <button className={cn(item, "text-destructive")} onClick={() => setMode("delete")}>
                <Trash2 className="h-5 w-5" aria-hidden />
                ポストを削除
              </button>
            </>
          ) : (
            <>
              <button
                className={item}
                onClick={() => {
                  if (!requireAuth()) return;
                  setMode("report");
                }}
              >
                <Flag className="h-5 w-5" aria-hidden />
                ポストを報告
              </button>
              <button
                className={item}
                onClick={async () => {
                  if (!requireAuth()) return;
                  close();
                  await muteUser(post.userId);
                }}
              >
                <VolumeX className="h-5 w-5" aria-hidden />@{author.handle} をミュート
              </button>
            </>
          )}
        </div>
      </Dialog>

      <Dialog
        open={mode === "edit"}
        onClose={close}
        title="ポストを編集"
        footer={
          <div className="flex items-center justify-end gap-3">
            <CharCount length={body.length} />
            <Button
              loading={busy}
              disabled={!body.trim() && !post.gif && !post.poll}
              onClick={async () => {
                setBusy(true);
                const ok = await editPost(post.id, body.trim());
                setBusy(false);
                if (ok) close();
              }}
            >
              保存
            </Button>
          </div>
        }
      >
        <div className="p-4">
          <label htmlFor={`edit-${post.id}`} className="sr-only">
            ポスト本文
          </label>
          <Textarea id={`edit-${post.id}`} data-autofocus value={body} maxLength={280} rows={6} onChange={(e) => setBody(e.target.value)} />
        </div>
      </Dialog>

      <Dialog open={mode === "report"} onClose={close} title="ポストを報告">
        <div className="space-y-4 p-4">
          <Field label="報告理由">
            {(id) => (
              <Select id={id} value={reason} onChange={(e) => setReason(e.target.value)}>
                <option value="spam">スパム</option>
                <option value="abuse">嫌がらせ・攻撃的な内容</option>
                <option value="misinformation">誤情報</option>
                <option value="sensitive">不適切なコンテンツ</option>
                <option value="other">その他</option>
              </Select>
            )}
          </Field>
          <Field label="詳細（任意）">{(id) => <Textarea id={id} value={details} maxLength={500} onChange={(e) => setDetails(e.target.value)} />}</Field>
          <Button
            className="w-full"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await reportPost(post.id, reason, details);
              setBusy(false);
              if (ok) close();
            }}
          >
            報告を送信
          </Button>
        </div>
      </Dialog>

      <Dialog open={mode === "delete"} onClose={close} title="ポストを削除" size="sm">
        <div className="space-y-4 p-5">
          <p className="text-sm text-muted-foreground">この操作は取り消せません。ポストと関連する返信・リアクションが削除されます。</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={close}>
              キャンセル
            </Button>
            <Button
              variant="destructive"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                const ok = await deletePost(post.id);
                setBusy(false);
                if (ok) {
                  close();
                  onDeleted?.();
                }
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
