"use client";

import { ArrowUp, ChevronDown, Square } from "lucide-react";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  running,
  model,
  status,
  onModel,
  large,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  running: boolean;
  model: string;
  status: "unknown" | "ok" | "error";
  onModel: () => void;
  large?: boolean;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, large ? 220 : 180)}px`;
  }, [value, large]);

  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (!running && value.trim()) onSend();
    }
  }

  return (
    <div className="rounded-3xl border bg-card p-3 shadow-soft transition-colors focus-within:border-input">
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKey}
        rows={large ? 2 : 1}
        placeholder="作りたいものを入力"
        aria-label="プロンプト"
        className={cn("block w-full resize-none bg-transparent px-2 pt-1 text-[15px] leading-relaxed placeholder:text-muted-foreground focus:outline-none", large ? "min-h-[3.5rem]" : "min-h-[1.75rem]")}
      />
      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onModel}
          className="inline-flex h-8 max-w-[70%] items-center gap-2 rounded-full px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          aria-label="モデル設定"
        >
          <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", status === "ok" ? "bg-success" : status === "error" ? "bg-destructive" : "bg-input")} aria-hidden />
          <span className="truncate">{model || "モデルを選択"}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden />
        </button>
        {running ? (
          <button type="button" onClick={onStop} aria-label="停止" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover">
            <Square className="h-3.5 w-3.5 fill-current" aria-hidden />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSend}
            disabled={!value.trim()}
            aria-label="送信"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-25"
          >
            <ArrowUp className="h-[18px] w-[18px]" strokeWidth={2.5} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
