"use client";

import { useRef, useState } from "react";
import { BarChart3, CalendarClock, MapPin, Plus, ShieldAlert, Smile, X } from "lucide-react";
import type { ReplyPermission } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useApp } from "./app-context";
import type { ComposeTool } from "./AppProvider";
import { Avatar, Button, Dialog, Input, Select } from "./ui";

export const EMOJIS = ["😀", "😂", "🥹", "😍", "🤔", "😎", "🙌", "👏", "🙏", "👍", "🔥", "✨", "🎉", "💡", "🌱", "🍋", "☕", "🎧", "📚", "🌈", "💪", "😴", "🥳", "❤️"];
const GIF_LABELS = ["拍手", "おめでとう", "ありがとう", "考え中", "びっくり", "大笑い", "おつかれさま", "いってきます"];
const MAX = 280;

const PERMISSIONS: { value: ReplyPermission; label: string }[] = [
  { value: "everyone", label: "全員が返信できます" },
  { value: "following", label: "フォローしているアカウントのみ" },
  { value: "mentioned", label: "@ポストしたアカウントのみ" },
];

export function CharCount({ length }: { length: number }) {
  const remaining = MAX - length;
  return (
    <span
      className={cn("text-xs tabular-nums", remaining < 0 ? "font-bold text-destructive" : remaining <= 20 ? "font-semibold text-warning" : "text-muted-foreground")}
      aria-label={`残り${remaining}文字`}
    >
      {length}/{MAX}
    </span>
  );
}

export function ComposeDialog() {
  const { compose, closeCompose, createPost, me, userById, posts, toast } = useApp();
  const opts = compose ?? {};
  const parent = opts.replyTo ? posts[opts.replyTo] : null;
  const parentUser = parent ? userById(parent.userId) : null;

  const [text, setText] = useState(opts.text ?? "");
  const [panel, setPanel] = useState<ComposeTool | null>(opts.tool ?? null);
  const [gif, setGif] = useState("");
  const [poll, setPoll] = useState<string[] | null>(opts.tool === "poll" ? ["", ""] : null);
  const [pollDuration, setPollDuration] = useState("1日");
  const [schedule, setSchedule] = useState("");
  const [location, setLocation] = useState("");
  const [warning, setWarning] = useState("");
  const [permission, setPermission] = useState<ReplyPermission>("everyone");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  const cleanPoll = poll?.map((o) => o.trim()).filter(Boolean) ?? [];
  const canSubmit = !busy && text.length <= MAX && (!!text.trim() || !!gif || cleanPoll.length >= 2);

  function togglePanel(tool: ComposeTool) {
    if (tool === "poll" && !poll) setPoll(["", ""]);
    setPanel((p) => (p === tool ? null : tool));
  }

  function insertEmoji(emoji: string) {
    const el = ref.current;
    if (!el) {
      setText((t) => t + emoji);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + emoji + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  async function submit() {
    if (poll && cleanPoll.length < 2 && !text.trim() && !gif) {
      toast("投票の選択肢を2つ以上入力してください", "error");
      return;
    }
    if (poll && poll.some((o) => o.trim()) && cleanPoll.length < 2) {
      toast("投票の選択肢を2つ以上入力してください", "error");
      return;
    }
    if (schedule && new Date(schedule).getTime() <= Date.now()) {
      toast("予約日時は未来の日時を指定してください", "error");
      return;
    }
    setBusy(true);
    const id = await createPost({
      text,
      replyTo: opts.replyTo ?? null,
      gif,
      poll: cleanPoll.length >= 2 ? cleanPoll : null,
      pollDuration,
      warning: warning.trim(),
      location: location.trim(),
      schedule,
      permission,
    });
    setBusy(false);
    if (id) closeCompose();
  }

  const tools: { id: ComposeTool; label: string; icon: React.ReactNode; active: boolean }[] = [
    { id: "gif", label: "GIFを追加", icon: <span className="text-[11px] font-extrabold leading-none">GIF</span>, active: !!gif },
    { id: "poll", label: "投票を追加", icon: <BarChart3 className="h-[18px] w-[18px]" aria-hidden />, active: !!poll },
    { id: "emoji", label: "絵文字を追加", icon: <Smile className="h-[18px] w-[18px]" aria-hidden />, active: false },
    { id: "schedule", label: "予約投稿", icon: <CalendarClock className="h-[18px] w-[18px]" aria-hidden />, active: !!schedule },
    { id: "location", label: "位置情報を追加", icon: <MapPin className="h-[18px] w-[18px]" aria-hidden />, active: !!location },
    { id: "warning", label: "センシティブな内容の警告", icon: <ShieldAlert className="h-[18px] w-[18px]" aria-hidden />, active: !!warning },
  ];

  return (
    <Dialog
      open
      onClose={closeCompose}
      title={parent ? "返信を書く" : "ポストを作成"}
      size="md"
      footer={
        <div className="flex items-center gap-1">
          <div className="flex flex-1 flex-wrap items-center gap-0.5" role="toolbar" aria-label="投稿ツール">
            {tools.map((t) => (
              <button
                key={t.id}
                type="button"
                title={t.label}
                aria-label={t.label}
                aria-pressed={panel === t.id}
                onClick={() => togglePanel(t.id)}
                className={cn(
                  "inline-flex h-10 w-10 items-center justify-center rounded-full text-link transition-colors hover:bg-accent",
                  (panel === t.id || t.active) && "bg-accent",
                )}
              >
                {t.icon}
              </button>
            ))}
          </div>
          <CharCount length={text.length} />
          <Button onClick={submit} disabled={!canSubmit} loading={busy} className="ml-2">
            {schedule ? "予約する" : parent ? "返信する" : "ポストする"}
          </Button>
        </div>
      }
    >
      <div className="px-4 pb-4 pt-3">
        {parent && parentUser ? (
          <div className="mb-3 rounded-xl bg-muted/60 p-3 text-sm">
            <p className="font-semibold">
              {parentUser.name} <span className="font-normal text-muted-foreground">@{parentUser.handle}</span>
            </p>
            <p className="mt-0.5 line-clamp-3 whitespace-pre-wrap text-muted-foreground">{parent.text}</p>
            <p className="mt-2 text-xs text-muted-foreground">返信先: @{parentUser.handle}</p>
          </div>
        ) : null}
        <div className="flex gap-3">
          <Avatar user={me} />
          <div className="min-w-0 flex-1">
            <textarea
              ref={ref}
              data-autofocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={parent ? "返信をポスト" : "いまどうしてる？"}
              aria-label="ポスト本文"
              rows={4}
              className="w-full resize-none bg-transparent py-2 text-lg leading-relaxed placeholder:text-muted-foreground focus-visible:outline-none"
            />

            {/* 添付のサマリー */}
            <div className="flex flex-wrap gap-2 pb-2">
              {gif ? <Chip label={`GIF: ${gif}`} onRemove={() => setGif("")} /> : null}
              {poll ? <Chip label={`投票（${cleanPoll.length}件の選択肢）`} onRemove={() => setPoll(null)} /> : null}
              {schedule ? <Chip label={`予約: ${schedule.replace("T", " ")}`} onRemove={() => setSchedule("")} /> : null}
              {location ? <Chip label={`📍 ${location}`} onRemove={() => setLocation("")} /> : null}
              {warning ? <Chip label={`警告: ${warning}`} onRemove={() => setWarning("")} /> : null}
            </div>

            {/* ツールパネル */}
            {panel === "emoji" ? (
              <div className="grid grid-cols-8 gap-1 rounded-xl border bg-card p-2" role="group" aria-label="絵文字">
                {EMOJIS.map((e) => (
                  <button key={e} type="button" onClick={() => insertEmoji(e)} className="h-9 rounded-lg text-xl transition-colors hover:bg-muted" aria-label={`${e}を挿入`}>
                    {e}
                  </button>
                ))}
              </div>
            ) : null}
            {panel === "gif" ? (
              <div className="flex flex-wrap gap-2 rounded-xl border bg-card p-3" role="group" aria-label="GIF">
                {GIF_LABELS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setGif(g);
                      setPanel(null);
                    }}
                    className={cn("rounded-full border px-3 py-1.5 text-sm font-medium transition-colors hover:bg-muted", gif === g && "border-ring bg-accent text-accent-foreground")}
                  >
                    {g}
                  </button>
                ))}
              </div>
            ) : null}
            {panel === "poll" && poll ? (
              <div className="space-y-2 rounded-xl border bg-card p-3">
                {poll.map((o, i) => (
                  <Input
                    key={i}
                    value={o}
                    maxLength={25}
                    placeholder={`選択肢 ${i + 1}`}
                    aria-label={`選択肢 ${i + 1}`}
                    onChange={(e) => setPoll(poll.map((x, j) => (j === i ? e.target.value : x)))}
                  />
                ))}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {poll.length < 4 ? (
                    <Button variant="outline" size="sm" onClick={() => setPoll([...poll, ""])}>
                      <Plus className="h-4 w-4" aria-hidden />
                      選択肢を追加
                    </Button>
                  ) : null}
                  <label className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
                    投票期間
                    <Select value={pollDuration} onChange={(e) => setPollDuration(e.target.value)} className="h-9 w-auto py-1">
                      <option value="1日">1日</option>
                      <option value="3日">3日</option>
                      <option value="7日">7日</option>
                    </Select>
                  </label>
                </div>
              </div>
            ) : null}
            {panel === "schedule" ? (
              <div className="rounded-xl border bg-card p-3">
                <label className="mb-1.5 block text-[13px] font-semibold" htmlFor="compose-schedule">
                  投稿する日時
                </label>
                <Input id="compose-schedule" type="datetime-local" value={schedule} onChange={(e) => setSchedule(e.target.value)} />
              </div>
            ) : null}
            {panel === "location" ? (
              <div className="rounded-xl border bg-card p-3">
                <label className="mb-1.5 block text-[13px] font-semibold" htmlFor="compose-location">
                  場所
                </label>
                <Input id="compose-location" value={location} maxLength={50} placeholder="例：東京" onChange={(e) => setLocation(e.target.value)} />
              </div>
            ) : null}
            {panel === "warning" ? (
              <div className="rounded-xl border bg-card p-3">
                <label className="mb-1.5 block text-[13px] font-semibold" htmlFor="compose-warning">
                  警告の内容
                </label>
                <Input id="compose-warning" value={warning} maxLength={60} placeholder="例：ネタバレを含みます" onChange={(e) => setWarning(e.target.value)} />
              </div>
            ) : null}

            {!parent ? (
              <div className="mt-3 flex items-center gap-2 border-t pt-3">
                <label htmlFor="compose-permission" className="sr-only">
                  返信できるユーザー
                </label>
                <Select id="compose-permission" value={permission} onChange={(e) => setPermission(e.target.value as ReplyPermission)} className="h-9 w-auto rounded-full py-1 text-[13px] font-semibold text-link">
                  {PERMISSIONS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-accent py-1 pl-3 pr-1 text-xs font-semibold text-accent-foreground">
      <span className="truncate">{label}</span>
      <button type="button" onClick={onRemove} aria-label={`${label}を削除`} className="inline-flex h-5 w-5 items-center justify-center rounded-full hover:bg-background/60">
        <X className="h-3 w-3" aria-hidden />
      </button>
    </span>
  );
}
