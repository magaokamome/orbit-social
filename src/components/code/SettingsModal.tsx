"use client";

import { Loader2, X } from "lucide-react";
import { useEffect } from "react";
import { cn } from "@/lib/utils";
import { PRESETS } from "./llm";
import type { LlmSettings, PresetId } from "./types";

const field = "h-11 w-full rounded-xl border bg-card px-3.5 text-sm placeholder:text-muted-foreground focus:border-input focus:outline-none focus:ring-2 focus:ring-ring/20";

export function SettingsModal({
  open,
  onClose,
  settings,
  onChange,
  models,
  status,
  statusMsg,
  checking,
  onCheck,
}: {
  open: boolean;
  onClose: () => void;
  settings: LlmSettings;
  onChange: (s: LlmSettings) => void;
  models: string[];
  status: "unknown" | "ok" | "error";
  statusMsg: string;
  checking: boolean;
  onCheck: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  function preset(id: PresetId) {
    onChange({ ...settings, preset: id, baseUrl: id === "custom" ? settings.baseUrl : PRESETS[id].baseUrl, model: "" });
  }

  return (
    <div className="absolute inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="モデル設定" className="animate-pop-in w-full max-w-md rounded-t-3xl border bg-popover p-5 shadow-pop sm:rounded-3xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold tracking-tight">モデル</h2>
          <button type="button" onClick={onClose} aria-label="閉じる" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <div className="mb-4 flex flex-wrap gap-1.5">
          {(Object.keys(PRESETS) as PresetId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => preset(id)}
              aria-pressed={settings.preset === id}
              className={cn("h-8 rounded-full border px-3.5 text-[13px] font-medium transition-colors", settings.preset === id ? "border-transparent bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              {PRESETS[id].label}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">URL</span>
            <input value={settings.baseUrl} onChange={(e) => onChange({ ...settings, preset: "custom", baseUrl: e.target.value })} placeholder="http://localhost:11434/v1" className={cn(field, "font-code")} spellCheck={false} />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">モデル</span>
            <input
              value={settings.model}
              onChange={(e) => onChange({ ...settings, model: e.target.value })}
              list="vibe-models"
              placeholder="qwen2.5-coder:7b"
              className={cn(field, "font-code")}
              spellCheck={false}
            />
            <datalist id="vibe-models">
              {models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          {models.length ? (
            <div className="flex flex-wrap gap-1.5">
              {models.slice(0, 12).map((m) => (
                <button key={m} type="button" onClick={() => onChange({ ...settings, model: m })} className={cn("font-code h-7 max-w-full truncate rounded-full border px-3 text-xs transition-colors", settings.model === m ? "border-transparent bg-accent font-semibold" : "text-muted-foreground hover:bg-muted")}>
                  {m}
                </button>
              ))}
            </div>
          ) : null}
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-muted-foreground">APIキー（任意）</span>
            <input type="password" value={settings.apiKey} onChange={(e) => onChange({ ...settings, apiKey: e.target.value })} autoComplete="off" className={field} />
          </label>
          <label className="block">
            <span className="mb-1 flex justify-between text-xs font-medium text-muted-foreground">
              <span>Temperature</span>
              <span className="font-code">{settings.temperature.toFixed(1)}</span>
            </span>
            <input type="range" min={0} max={1} step={0.1} value={settings.temperature} onChange={(e) => onChange({ ...settings, temperature: Number(e.target.value) })} className="w-full accent-[hsl(var(--primary))]" />
          </label>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3">
          <p className={cn("min-w-0 flex-1 text-[13px]", status === "error" ? "text-destructive" : "text-muted-foreground")}>
            {status === "ok" ? `接続OK · ${models.length} models` : status === "error" ? statusMsg : ""}
          </p>
          <button type="button" onClick={onCheck} disabled={checking} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60">
            {checking ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            接続を確認
          </button>
        </div>
      </div>
    </div>
  );
}
