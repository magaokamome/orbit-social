"use client";

import { Download, Eye, FileCode2, FilePlus2, GitCompare, RefreshCw, Share2, SquareTerminal, Trash2, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";
import { diffLines, foldDiff } from "./diff";
import { buildPreview, cleanPath } from "./protocol";
import type { ChatMessage, Files } from "./types";

export type WorkTab = "preview" | "code" | "diff";

type Log = { level: string; text: string };

function IconBtn({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn("inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground", active && "bg-muted text-foreground")}
    >
      {children}
    </button>
  );
}

/* ---------------------------------------------------------------- Preview */
function Preview({ files, running, name }: { files: Files; running: boolean; name: string }) {
  const built = useMemo(() => buildPreview(files), [files]);
  const [doc, setDoc] = useState<string | null>(built);
  const [nonce, setNonce] = useState(0);
  const [logs, setLogs] = useState<Log[]>([]);
  const [showLog, setShowLog] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDoc(built), running ? 700 : 120);
    return () => clearTimeout(t);
  }, [built, running]);

  useEffect(() => {
    setLogs([]);
  }, [doc, nonce]);

  useEffect(() => {
    function onMsg(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow) return;
      const d = e.data as { __vibe?: number; level?: string; args?: string[] };
      if (!d || !d.__vibe) return;
      setLogs((l) => [...l.slice(-199), { level: String(d.level), text: (d.args ?? []).join(" ") }]);
    }
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  function download() {
    if (!built) return;
    const url = URL.createObjectURL(new Blob([built.replace(/<script>\(function\(\)\{var s=function[\s\S]*?<\/script>/, "")], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name.replace(/[^\w\-]+/g, "_") || "app"}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const errors = logs.filter((l) => l.level === "error").length;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-end gap-0.5 px-3 pb-2">
        <IconBtn label="再読み込み" onClick={() => setNonce((n) => n + 1)}>
          <RefreshCw className="h-4 w-4" aria-hidden />
        </IconBtn>
        <IconBtn label="コンソール" onClick={() => setShowLog((v) => !v)} active={showLog}>
          <span className="relative">
            <SquareTerminal className="h-4 w-4" aria-hidden />
            {errors ? <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-destructive" /> : null}
          </span>
        </IconBtn>
        <IconBtn label="HTMLをダウンロード" onClick={download}>
          <Download className="h-4 w-4" aria-hidden />
        </IconBtn>
      </div>
      <div className="mx-3 mb-3 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-white">
        {doc ? (
          <iframe
            key={nonce}
            ref={frame}
            title="プレビュー"
            srcDoc={doc}
            sandbox="allow-scripts allow-modals allow-forms allow-popups allow-pointer-lock"
            className="h-full w-full min-h-0 flex-1 border-0 bg-white"
          />
        ) : (
          <div className="flex flex-1 items-center justify-center bg-card text-muted-foreground">
            <Eye className="h-6 w-6" aria-hidden />
          </div>
        )}
        {showLog ? (
          <div className="font-code scrollbar-thin max-h-40 shrink-0 overflow-y-auto border-t bg-card px-3 py-2 text-xs text-foreground">
            {logs.length ? (
              logs.map((l, i) => (
                <div key={i} className={cn("whitespace-pre-wrap break-words py-0.5", l.level === "error" && "text-destructive", l.level === "warn" && "text-warning")}>
                  {l.text}
                </div>
              ))
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- Code */
function Editor({ path, value, readOnly, onChange }: { path: string; value: string; readOnly: boolean; onChange: (v: string) => void }) {
  const gutter = useRef<HTMLDivElement>(null);
  const lines = useMemo(() => {
    const n = value.split("\n").length;
    return Array.from({ length: n }, (_, i) => i + 1).join("\n");
  }, [value]);

  function onKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key !== "Tab" || e.nativeEvent.isComposing) return;
    e.preventDefault();
    const el = e.currentTarget;
    const { selectionStart: s, selectionEnd: en } = el;
    const next = value.slice(0, s) + "  " + value.slice(en);
    onChange(next);
    requestAnimationFrame(() => el.setSelectionRange(s + 2, s + 2));
  }

  return (
    <div className="font-code flex min-h-0 flex-1 overflow-hidden rounded-2xl border bg-card text-[13px] leading-5">
      <div ref={gutter} aria-hidden className="w-11 shrink-0 select-none overflow-hidden border-r bg-subtle py-3 pr-2 text-right text-muted-foreground/70">
        <pre className="font-code">{lines}</pre>
      </div>
      <textarea
        key={path}
        value={value}
        readOnly={readOnly}
        spellCheck={false}
        wrap="off"
        aria-label={path}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKey}
        onScroll={(e) => {
          if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
        }}
        className="scrollbar-thin min-w-0 flex-1 resize-none overflow-auto whitespace-pre bg-transparent px-3 py-3 leading-5 focus:outline-none"
      />
    </div>
  );
}

function CodeView({
  files,
  active,
  onActive,
  running,
  onEdit,
  onCreate,
  onDelete,
}: {
  files: Files;
  active: string | null;
  onActive: (p: string) => void;
  running: boolean;
  onEdit: (p: string, c: string) => void;
  onCreate: (p: string) => void;
  onDelete: (p: string) => void;
}) {
  const names = Object.keys(files).sort((a, b) => (a === "index.html" ? -1 : b === "index.html" ? 1 : a.localeCompare(b)));
  const current = active && files[active] != null ? active : names[0] ?? null;
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  function submit() {
    const p = cleanPath(draft);
    if (p && files[p] == null) {
      onCreate(p);
      onActive(p);
    }
    setAdding(false);
    setDraft("");
  }

  return (
    <div className="flex min-h-0 flex-1 gap-3 px-3 pb-3">
      <div className="flex w-40 shrink-0 flex-col gap-0.5 overflow-y-auto scrollbar-thin">
        {names.map((n) => (
          <div key={n} className="group relative">
            <button
              type="button"
              onClick={() => onActive(n)}
              className={cn("font-code flex h-8 w-full items-center gap-2 rounded-lg px-2.5 text-left text-[12.5px] transition-colors hover:bg-muted", n === current ? "bg-muted font-semibold" : "text-muted-foreground")}
            >
              <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="truncate">{n}</span>
            </button>
            {!running ? (
              <button
                type="button"
                onClick={() => onDelete(n)}
                aria-label={`${n}を削除`}
                className="absolute right-1 top-1 hidden h-6 w-6 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-destructive group-hover:flex"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
              </button>
            ) : null}
          </div>
        ))}
        {running ? null : adding ? (
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={submit}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) submit();
              if (e.key === "Escape") {
                setAdding(false);
                setDraft("");
              }
            }}
            placeholder="file.js"
            aria-label="ファイル名"
            className="font-code h-8 rounded-lg border bg-card px-2.5 text-[12.5px] focus:outline-none"
          />
        ) : (
          <button type="button" onClick={() => setAdding(true)} aria-label="ファイルを追加" className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <FilePlus2 className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>
      {current ? (
        <Editor path={current} value={files[current]} readOnly={running} onChange={(v) => onEdit(current, v)} />
      ) : (
        <div className="flex flex-1 items-center justify-center rounded-2xl border text-muted-foreground">
          <FileCode2 className="h-6 w-6" aria-hidden />
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- Diff */
function DiffView({ msg, files, focus }: { msg: ChatMessage | null; files: Files; focus: string | null }) {
  const items = useMemo(() => {
    if (!msg?.prev) return [];
    return Object.keys(msg.prev).map((path) => {
      const before = msg.prev![path];
      const rows = foldDiff(diffLines(before ?? "", files[path] ?? ""));
      return { path, rows, status: before == null ? "new" : "edit" };
    });
  }, [msg, files]);

  useEffect(() => {
    if (focus) document.getElementById(`diff-${focus}`)?.scrollIntoView({ block: "start" });
  }, [focus, items.length]);

  if (!items.length) {
    return (
      <div className="flex flex-1 items-center justify-center text-muted-foreground">
        <GitCompare className="h-6 w-6" aria-hidden />
      </div>
    );
  }
  return (
    <div className="scrollbar-thin min-h-0 flex-1 space-y-3 overflow-y-auto px-3 pb-3">
      {items.map((it) => (
        <section key={it.path} id={`diff-${it.path}`} className="overflow-hidden rounded-2xl border bg-card">
          <h3 className="font-code flex items-center gap-2 border-b bg-subtle px-3.5 py-2 text-[12.5px] font-semibold">
            <FileCode2 className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
            {it.path}
            {it.status === "new" ? <span className="font-sans text-xs font-normal text-muted-foreground">新規</span> : null}
          </h3>
          <div className="font-code overflow-x-auto text-[12.5px] leading-5">
            {it.rows.map((l, i) =>
              l ? (
                <div
                  key={i}
                  className={cn(
                    "flex min-w-max whitespace-pre",
                    l.t === "add" && "bg-[hsl(var(--vibe-add)/0.12)]",
                    l.t === "del" && "bg-[hsl(var(--vibe-del)/0.12)]",
                  )}
                >
                  <span className="w-9 shrink-0 select-none pr-2 text-right text-muted-foreground/60">{l.a ?? ""}</span>
                  <span className="w-9 shrink-0 select-none pr-2 text-right text-muted-foreground/60">{l.b ?? ""}</span>
                  <span className={cn("w-4 shrink-0 select-none", l.t === "add" && "text-[hsl(var(--vibe-add))]", l.t === "del" && "text-[hsl(var(--vibe-del))]")}>{l.t === "add" ? "+" : l.t === "del" ? "−" : " "}</span>
                  <span className="pr-4">{l.s}</span>
                </div>
              ) : (
                <div key={i} className="select-none bg-muted/50 px-3 text-muted-foreground">
                  ⋯
                </div>
              ),
            )}
          </div>
        </section>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- Panel */
export function WorkPanel({
  name,
  files,
  running,
  tab,
  onTab,
  activeFile,
  onActiveFile,
  onEdit,
  onCreate,
  onDelete,
  diffMsg,
  diffFocus,
  onShare,
  onClose,
}: {
  name: string;
  files: Files;
  running: boolean;
  tab: WorkTab;
  onTab: (t: WorkTab) => void;
  activeFile: string | null;
  onActiveFile: (p: string) => void;
  onEdit: (p: string, c: string) => void;
  onCreate: (p: string) => void;
  onDelete: (p: string) => void;
  diffMsg: ChatMessage | null;
  diffFocus: string | null;
  onShare: () => void;
  onClose?: () => void;
}) {
  const tabs: { id: WorkTab; label: string; icon: typeof Eye }[] = [
    { id: "preview", label: "プレビュー", icon: Eye },
    { id: "code", label: "コード", icon: FileCode2 },
    { id: "diff", label: "差分", icon: GitCompare },
  ];
  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-subtle">
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <div role="tablist" className="inline-flex rounded-full bg-muted p-1">
          {tabs.map((t) => (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => onTab(t.id)}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition-colors", tab === t.id ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground")}
            >
              <t.icon className="h-3.5 w-3.5" aria-hidden />
              {t.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onShare}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card px-3.5 text-[13px] font-medium transition-colors hover:bg-muted"
          >
            <Share2 className="h-3.5 w-3.5" aria-hidden />
            共有
          </button>
          {onClose ? (
            <IconBtn label="閉じる" onClick={onClose}>
              <X className="h-4 w-4" aria-hidden />
            </IconBtn>
          ) : null}
        </div>
      </div>
      {tab === "preview" ? <Preview files={files} running={running} name={name} /> : null}
      {tab === "code" ? <CodeView files={files} active={activeFile} onActive={onActiveFile} running={running} onEdit={onEdit} onCreate={onCreate} onDelete={onDelete} /> : null}
      {tab === "diff" ? <DiffView msg={diffMsg} files={files} focus={diffFocus} /> : null}
    </div>
  );
}
