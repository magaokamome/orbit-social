"use client";

import { FileCode2, Undo2 } from "lucide-react";
import { memo, useEffect, useMemo, useRef } from "react";
import { cn } from "@/lib/utils";
import { parseOutput } from "./protocol";
import type { ChatMessage } from "./types";

function Text({ text }: { text: string }) {
  const parts = text.split(/```[^\n]*\n?/);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <pre key={i} className="font-code my-2 overflow-x-auto rounded-xl bg-muted p-3 text-[12.5px] leading-relaxed">
            {part.replace(/\n$/, "")}
          </pre>
        ) : part.trim() ? (
          <p key={i} className="whitespace-pre-wrap break-words">
            {part.trim()}
          </p>
        ) : null,
      )}
    </>
  );
}

const Bubble = memo(function Bubble({
  m,
  live,
  canUndo,
  onUndo,
  onOpenDiff,
}: {
  m: ChatMessage;
  live: boolean;
  canUndo: boolean;
  onUndo: () => void;
  onOpenDiff: (path: string) => void;
}) {
  const parsed = useMemo(() => (m.role === "assistant" ? parseOutput(m.content) : null), [m.role, m.content]);

  if (m.role === "user") {
    return (
      <div className="flex justify-end">
        <p className="max-w-[88%] whitespace-pre-wrap break-words rounded-3xl bg-muted px-4 py-2.5 text-[15px] leading-relaxed">{m.content}</p>
      </div>
    );
  }

  const changes = m.changes ?? [];
  const writing = live ? parsed?.writing : null;
  return (
    <div className="space-y-2.5 text-[15px] leading-relaxed">
      {parsed?.text ? <Text text={parsed.text} /> : null}
      {live && !parsed?.text && !writing ? <p className="vibe-shimmer font-medium">考え中</p> : null}
      {writing ? (
        <p className="vibe-shimmer flex items-center gap-2 text-sm font-medium">
          <span className="font-code">{writing}</span> を書き込み中
        </p>
      ) : null}
      {changes.length ? (
        <ul className={cn("overflow-hidden rounded-2xl border bg-card", m.reverted && "opacity-50")}>
          {changes.map((c) => (
            <li key={c.path} className="border-b last:border-b-0">
              <button type="button" onClick={() => onOpenDiff(c.path)} className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] transition-colors hover:bg-muted">
                <FileCode2 className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="font-code min-w-0 flex-1 truncate">{c.path}</span>
                {c.status === "new" ? <span className="text-xs text-muted-foreground">新規</span> : null}
                <span className="font-code text-xs font-medium text-[hsl(var(--vibe-add))]">+{c.added}</span>
                <span className="font-code text-xs font-medium text-[hsl(var(--vibe-del))]">−{c.removed}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {canUndo ? (
        <button type="button" onClick={onUndo} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
          <Undo2 className="h-3.5 w-3.5" aria-hidden />
          元に戻す
        </button>
      ) : null}
      {m.reverted ? <p className="text-xs text-muted-foreground">元に戻しました</p> : null}
      {m.error ? <p className="rounded-xl bg-destructive/10 px-3 py-2 text-[13px] text-destructive">{m.error}</p> : null}
    </div>
  );
});

export function Chat({
  messages,
  running,
  onUndo,
  onOpenDiff,
}: {
  messages: ChatMessage[];
  running: boolean;
  onUndo: (id: string) => void;
  onOpenDiff: (id: string, path: string) => void;
}) {
  const endRef = useRef<HTMLDivElement>(null);
  const last = messages[messages.length - 1];
  const stick = useRef(true);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (stick.current) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, last?.content]);

  const undoId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.role === "assistant" && m.changes?.length && !m.reverted) return m.id;
    }
    return null;
  }, [messages]);

  return (
    <div
      ref={boxRef}
      onScroll={(e) => {
        const el = e.currentTarget;
        stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
      }}
      className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 py-5"
    >
      <div className="mx-auto max-w-2xl space-y-6">
        {messages.map((m, i) => (
          <Bubble
            key={m.id}
            m={m}
            live={running && i === messages.length - 1}
            canUndo={!running && m.id === undoId}
            onUndo={() => onUndo(m.id)}
            onOpenDiff={(p) => onOpenDiff(m.id, p)}
          />
        ))}
        <div ref={endRef} />
      </div>
    </div>
  );
}
