"use client";

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import Link from "@/lib/Link";
import { useRouter, useSearchParams } from "@/lib/router";
import { ArrowLeft, Mail, MoreHorizontal, Send, SquarePen, Trash2 } from "lucide-react";
import { useApp } from "@/components/app-context";
import { Avatar, Button, Dialog, EmptyState, PageHeader, Spinner, VerifiedBadge } from "@/components/ui";
import { supabase, supaMessage } from "@/lib/supabase";
import type { Profile } from "@/lib/types";
import { cn, timeAgo } from "@/lib/utils";

function NewMessageDialog({ onClose, onPick }: { onClose: () => void; onPick: (id: string) => void }) {
  const { users, meId, toast } = useApp();
  const [people, setPeople] = useState<Profile[] | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const res = await supabase.rpc("get_dm_recipients");
      if (!alive) return;
      if (res.error) {
        toast(supaMessage(res.error), "error");
        setPeople([]);
        return;
      }
      const ids = new Set(((res.data || []) as { id: string }[]).map((p) => p.id));
      setPeople(users.filter((u) => u.id !== meId && ids.has(u.id)));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Dialog open onClose={onClose} title="新しいメッセージ">
      {people === null ? (
        <Spinner className="py-10" />
      ) : people.length ? (
        <ul className="py-1">
          {people.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => onPick(u.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted">
                <Avatar user={u} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{u.name}</span>
                  <span className="block truncate text-sm text-muted-foreground">@{u.handle}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="メッセージできるユーザーがいません" description="会話できるアカウントが増えると、ここに表示されます。" />
      )}
    </Dialog>
  );
}

function MessagesInner() {
  const router = useRouter();
  const params = useSearchParams();
  const cParam = params.get("c") || "";
  const { authUser, ready, conversations, userById, sendMessage, startConversation, leaveConversation, openAuth } = useApp();
  const [newOpen, setNewOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  const sorted = [...conversations].sort(
    (a, b) => new Date(b.messages.at(-1)?.at || 0).getTime() - new Date(a.messages.at(-1)?.at || 0).getTime(),
  );
  const selected = sorted.find((c) => c.id === cParam) ?? null;
  const desktopSelected = selected ?? sorted[0] ?? null;
  const active = desktopSelected;
  const lastLen = active?.messages.length ?? 0;

  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [lastLen, active?.id]);

  if (ready && !authUser) {
    return (
      <>
        <PageHeader title="メッセージ" />
        <EmptyState
          icon={<Mail className="h-7 w-7" aria-hidden />}
          title="メッセージを利用するにはログイン"
          description="ログインすると会話の送受信ができます。"
          action={<Button onClick={() => openAuth("signin")}>ログイン / 新規登録</Button>}
        />
      </>
    );
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!active || !text.trim()) return;
    setSending(true);
    const ok = await sendMessage(active.id, text);
    setSending(false);
    if (ok) setText("");
  }

  const other = active ? userById(active.userId) : null;

  return (
    <>
      <div className={cn(selected ? "hidden sm:block" : "block")}>
        <PageHeader
          title="メッセージ"
          right={
            <Button variant="ghost" size="icon" aria-label="新しいメッセージ" onClick={() => setNewOpen(true)}>
              <SquarePen className="h-5 w-5" aria-hidden />
            </Button>
          }
        />
      </div>
      <div className={cn("flex sm:h-[calc(100dvh-3.5rem)]", selected ? "h-[calc(100dvh-4rem)]" : "h-[calc(100dvh-7.5rem)]")}>
        {/* 会話一覧 */}
        <div className={cn("w-full shrink-0 overflow-y-auto border-r scrollbar-thin sm:block sm:w-64", selected ? "hidden" : "block")}>
          {sorted.length ? (
            <ul>
              {sorted.map((c) => {
                const u = userById(c.userId);
                const last = c.messages.at(-1);
                const isActive = active?.id === c.id;
                return (
                  <li key={c.id}>
                    <Link
                      href={`/messages?c=${c.id}`}
                      aria-current={isActive ? "true" : undefined}
                      className={cn("flex items-center gap-3 border-b px-4 py-3.5 transition-colors hover:bg-muted/60", isActive && "bg-accent/60 sm:bg-accent/60")}
                    >
                      <Avatar user={u} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <strong className="truncate">{u.name}</strong>
                          {last ? <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(last.at)}</span> : null}
                        </span>
                        <span className="block truncate text-sm text-muted-foreground">{last ? (last.mine ? "あなた: " : "") + last.text : "メッセージはまだありません"}</span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState className="py-10" title="会話はまだありません" description="新しいメッセージを作成してみましょう。" action={<Button size="sm" onClick={() => setNewOpen(true)}>メッセージを作成</Button>} />
          )}
        </div>

        {/* チャット */}
        <section className={cn("min-w-0 flex-1 flex-col sm:flex", selected ? "flex" : "hidden")} aria-label="会話">
          {active && other ? (
            <>
              <div className="flex items-center gap-2 border-b px-3 py-2.5">
                <Button variant="ghost" size="icon-sm" className="sm:hidden" aria-label="会話一覧へ" onClick={() => router.push("/messages")}>
                  <ArrowLeft className="h-5 w-5" aria-hidden />
                </Button>
                <Link href={`/u/${other.handle}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Avatar user={other} size="sm" />
                  <span className="min-w-0 leading-tight">
                    <span className="flex items-center gap-1 truncate font-bold">
                      {other.name}
                      {other.verified ? <VerifiedBadge /> : null}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">@{other.handle}</span>
                  </span>
                </Link>
                <Button variant="ghost" size="icon-sm" aria-label="会話の設定" onClick={() => setMenuOpen(true)}>
                  <MoreHorizontal className="h-5 w-5" aria-hidden />
                </Button>
              </div>
              <div ref={bodyRef} className="flex flex-1 flex-col gap-2 overflow-y-auto p-4 scrollbar-thin" aria-live="polite">
                {active.messages.length ? (
                  active.messages.map((m) => (
                    <div key={m.id} className={cn("flex max-w-[82%] flex-col", m.mine ? "items-end self-end" : "items-start self-start")}>
                      <p className={cn("whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 leading-relaxed [overflow-wrap:anywhere]", m.mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-muted")}>
                        {m.text}
                      </p>
                      <span className="mt-0.5 px-1 text-[11px] text-muted-foreground">{timeAgo(m.at)}</span>
                    </div>
                  ))
                ) : (
                  <p className="m-auto text-sm text-muted-foreground">最初のメッセージを送ってみましょう。</p>
                )}
              </div>
              <form onSubmit={onSend} className="safe-bottom flex items-center gap-2 border-t p-3">
                <label htmlFor="chat-input" className="sr-only">
                  メッセージ
                </label>
                <input
                  id="chat-input"
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="メッセージを入力"
                  autoComplete="off"
                  maxLength={1000}
                  className="h-11 min-w-0 flex-1 rounded-full bg-muted px-4 placeholder:text-muted-foreground focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                />
                <Button type="submit" size="icon" aria-label="送信" disabled={!text.trim()} loading={sending}>
                  {sending ? null : <Send className="h-[18px] w-[18px]" aria-hidden />}
                </Button>
              </form>
              <Dialog open={menuOpen} onClose={() => setMenuOpen(false)} title="会話の設定" size="sm">
                <div className="space-y-3 p-5">
                  <p className="text-sm text-muted-foreground">{other.name}さんとの会話を一覧から削除します。</p>
                  <Button
                    variant="destructive"
                    className="w-full"
                    onClick={async () => {
                      const ok = await leaveConversation(active.id);
                      if (ok) {
                        setMenuOpen(false);
                        router.push("/messages");
                      }
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                    会話を削除
                  </Button>
                </div>
              </Dialog>
            </>
          ) : (
            <EmptyState
              icon={<Mail className="h-7 w-7" aria-hidden />}
              title="メッセージを送信しましょう"
              description="会話したい相手を選択してください。"
              action={<Button onClick={() => setNewOpen(true)}>メッセージを作成</Button>}
            />
          )}
        </section>
      </div>
      {newOpen ? (
        <NewMessageDialog
          onClose={() => setNewOpen(false)}
          onPick={async (id) => {
            setNewOpen(false);
            const cid = await startConversation(id);
            if (cid) router.push(`/messages?c=${cid}`);
          }}
        />
      ) : null}
    </>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<PageHeader title="メッセージ" />}>
      <MessagesInner />
    </Suspense>
  );
}
