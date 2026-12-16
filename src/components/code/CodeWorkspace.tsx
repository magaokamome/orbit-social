"use client";

import { MessageSquare, Eye, PanelLeft, Pencil, Plus, SlidersHorizontal, Trash2, CodeXml } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/components/app-context";
import { cn } from "@/lib/utils";
import { Chat } from "./Chat";
import { Composer } from "./Composer";
import { diffStat } from "./diff";
import { DEFAULT_SETTINGS, listModels, llmErrorMessage, streamChat } from "./llm";
import { buildMessages, countChanges, parseOutput } from "./protocol";
import { SettingsModal } from "./SettingsModal";
import { uid, usePersisted } from "./store";
import type { ChatMessage, LlmSettings, Project } from "./types";
import { WorkPanel, type WorkTab } from "./WorkPanel";

const SUGGESTIONS = ["ToDoアプリ", "電卓", "ポモドーロタイマー", "ブロック崩し"];

function newProject(): Project {
  return { id: uid(), name: "新しいプロジェクト", files: {}, messages: [], updatedAt: Date.now() };
}

export default function CodeWorkspace() {
  const { openCompose } = useApp();
  const [projects, setProjects] = usePersisted<Project[]>("lime2.code.projects", () => [newProject()]);
  const [activeId, setActiveId] = usePersisted<string>("lime2.code.active", () => "");
  const [settings, setSettings] = usePersisted<LlmSettings>("lime2.code.llm", () => DEFAULT_SETTINGS);

  const [input, setInput] = useState("");
  const [runningId, setRunningId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [tab, setTab] = useState<WorkTab>("preview");
  const [activeFile, setActiveFile] = useState<string | null>(null);
  const [diffMsgId, setDiffMsgId] = useState<string | null>(null);
  const [diffFocus, setDiffFocus] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"chat" | "work">("chat");
  const [sidebar, setSidebar] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const [models, setModels] = useState<string[]>([]);
  const [status, setStatus] = useState<"unknown" | "ok" | "error">("unknown");
  const [statusMsg, setStatusMsg] = useState("");
  const [checking, setChecking] = useState(false);

  const project = useMemo(() => projects.find((p) => p.id === activeId) ?? projects[0], [projects, activeId]);

  useEffect(() => {
    if (!projects.length) {
      const p = newProject();
      setProjects([p]);
      setActiveId(p.id);
    } else if (project && project.id !== activeId) {
      setActiveId(project.id);
    }
  }, [projects, project, activeId, setProjects, setActiveId]);

  useEffect(() => {
    setSidebar(window.innerWidth >= 1280);
  }, []);

  const patch = useCallback(
    (id: string, fn: (p: Project) => Project) => setProjects((list) => list.map((p) => (p.id === id ? fn(p) : p))),
    [setProjects],
  );

  /* ------------------------------------------------------------ connection */
  const check = useCallback(async () => {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    setChecking(true);
    try {
      const ids = await listModels(settings, ctrl.signal);
      setModels(ids);
      setStatus("ok");
      setStatusMsg("");
      setSettings((s) => (s.model || !ids[0] ? s : { ...s, model: ids[0] }));
    } catch (e) {
      setModels([]);
      setStatus("error");
      setStatusMsg(ctrl.signal.aborted ? "接続がタイムアウトしました。" : llmErrorMessage(e));
    } finally {
      clearTimeout(timer);
      setChecking(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.baseUrl, settings.apiKey, setSettings]);

  useEffect(() => {
    const t = setTimeout(check, 400);
    return () => clearTimeout(t);
  }, [check]);

  /* ------------------------------------------------------------ run */
  async function send(text?: string) {
    const prompt = (text ?? input).trim();
    if (!prompt || runningId || !project) return;
    if (!settings.model.trim()) {
      setSettingsOpen(true);
      return;
    }
    const proj = project;
    const before = proj.files;
    const history = proj.messages;
    const aid = uid();
    const userMsg: ChatMessage = { id: uid(), role: "user", content: prompt, createdAt: Date.now() };
    const asst: ChatMessage = { id: aid, role: "assistant", content: "", createdAt: Date.now() };
    patch(proj.id, (p) => ({
      ...p,
      name: p.messages.length ? p.name : prompt.slice(0, 28),
      messages: [...p.messages, userMsg, asst],
      updatedAt: Date.now(),
    }));
    setInput("");
    setRunningId(proj.id);
    setTab("preview");

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let acc = "";
    let timer: ReturnType<typeof setTimeout> | null = null;
    const flush = () => {
      timer = null;
      const parsed = parseOutput(acc);
      const content = acc;
      patch(proj.id, (p) => ({ ...p, files: { ...before, ...parsed.files }, messages: p.messages.map((m) => (m.id === aid ? { ...m, content } : m)) }));
    };
    let error: string | undefined;
    try {
      await streamChat({
        settings,
        messages: buildMessages(before, history, prompt),
        signal: ctrl.signal,
        onText: (t) => {
          acc = t;
          if (!timer) timer = setTimeout(flush, 80);
        },
      });
    } catch (e) {
      error = llmErrorMessage(e);
    }
    if (timer) clearTimeout(timer);

    const parsed = parseOutput(acc);
    const prev: Record<string, string | null> = {};
    for (const k of Object.keys(parsed.files)) {
      if (parsed.files[k] !== before[k]) prev[k] = before[k] ?? null;
    }
    const nextFiles = { ...before, ...parsed.files };
    const changes = countChanges(prev, nextFiles, diffStat);
    if (!error && !acc.trim()) error = "応答が空です。モデルを確認してください。";
    patch(proj.id, (p) => ({
      ...p,
      files: nextFiles,
      updatedAt: Date.now(),
      messages: p.messages.map((m) => (m.id === aid ? { ...m, content: acc, changes: changes.length ? changes : undefined, prev: changes.length ? prev : undefined, error } : m)),
    }));
    abortRef.current = null;
    setRunningId(null);
  }

  function stop() {
    abortRef.current?.abort();
  }

  function undo(id: string) {
    if (!project) return;
    patch(project.id, (p) => {
      const m = p.messages.find((x) => x.id === id);
      if (!m?.prev) return p;
      const files = { ...p.files };
      for (const [k, v] of Object.entries(m.prev)) {
        if (v == null) delete files[k];
        else files[k] = v;
      }
      return { ...p, files, messages: p.messages.map((x) => (x.id === id ? { ...x, reverted: true } : x)) };
    });
  }

  /* ------------------------------------------------------------ projects */
  function addProject() {
    const p = newProject();
    setProjects((l) => [p, ...l]);
    setActiveId(p.id);
    setInput("");
    setActiveFile(null);
    setDiffMsgId(null);
    setMobileView("chat");
    if (window.innerWidth < 1280) setSidebar(false);
  }

  function removeProject(id: string) {
    if (runningId === id) return;
    if (!window.confirm("このプロジェクトを削除しますか？")) return;
    setProjects((l) => l.filter((p) => p.id !== id));
  }

  function commitRename() {
    if (renaming) {
      const name = draftName.trim();
      if (name) patch(renaming, (p) => ({ ...p, name }));
    }
    setRenaming(null);
  }

  /* ------------------------------------------------------------ derived */
  const messages = project?.messages ?? [];
  const files = project?.files ?? {};
  const hero = messages.length === 0 && Object.keys(files).length === 0;
  const running = runningId !== null;

  const diffMsg = useMemo(() => {
    const byId = messages.find((m) => m.id === diffMsgId && m.changes?.length);
    if (byId) return byId;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i].changes?.length && !messages[i].reverted) return messages[i];
    }
    return null;
  }, [messages, diffMsgId]);

  if (!project) return null;

  const composer = (large: boolean) => (
    <Composer
      value={input}
      onChange={setInput}
      onSend={() => send()}
      onStop={stop}
      running={running}
      model={settings.model}
      status={status}
      onModel={() => setSettingsOpen(true)}
      large={large}
      autoFocus={large}
    />
  );

  return (
    <div className="vibe relative flex h-full min-h-0 overflow-hidden">
      {/* ---------------------------------------------------------- sidebar */}
      {sidebar ? <button type="button" aria-label="閉じる" onClick={() => setSidebar(false)} className="absolute inset-0 z-30 bg-black/30 xl:hidden" /> : null}
      <aside
        aria-label="プロジェクト"
        className={cn("absolute inset-y-0 left-0 z-40 w-72 flex-col border-r bg-background shadow-pop xl:static xl:z-auto xl:shadow-none", sidebar ? "flex" : "hidden")}
      >
        <div className="flex h-14 shrink-0 items-center justify-between px-4">
          <span className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <CodeXml className="h-[18px] w-[18px]" aria-hidden />
            コード
          </span>
          <button type="button" onClick={addProject} aria-label="新規プロジェクト" className="inline-flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:bg-muted">
            <Plus className="h-[18px] w-[18px]" aria-hidden />
          </button>
        </div>
        <ul className="scrollbar-thin min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
          {projects.map((p) => (
            <li key={p.id} className="group relative">
              {renaming === p.id ? (
                <input
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={commitRename}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) commitRename();
                    if (e.key === "Escape") setRenaming(null);
                  }}
                  aria-label="プロジェクト名"
                  className="h-10 w-full rounded-xl border bg-card px-3 text-sm focus:outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setActiveId(p.id);
                    setActiveFile(null);
                    setDiffMsgId(null);
                    if (window.innerWidth < 1280) setSidebar(false);
                  }}
                  aria-current={p.id === project.id ? "true" : undefined}
                  className={cn("flex h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-sm transition-colors hover:bg-muted", p.id === project.id ? "bg-muted font-semibold" : "text-foreground/80")}
                >
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  {runningId === p.id ? <span className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-foreground" aria-label="実行中" /> : null}
                </button>
              )}
              {renaming !== p.id ? (
                <span className="absolute right-1.5 top-1.5 hidden items-center gap-0.5 rounded-lg bg-muted group-focus-within:flex group-hover:flex">
                  <button
                    type="button"
                    onClick={() => {
                      setRenaming(p.id);
                      setDraftName(p.name);
                    }}
                    aria-label="名前を変更"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                  </button>
                  <button type="button" onClick={() => removeProject(p.id)} aria-label="削除" className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-destructive">
                    <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </span>
              ) : null}
            </li>
          ))}
        </ul>
        <div className="shrink-0 border-t p-2">
          <button type="button" onClick={() => setSettingsOpen(true)} className="flex h-10 w-full items-center gap-2.5 rounded-xl px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground">
            <SlidersHorizontal className="h-4 w-4" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-left">{settings.model || "モデル"}</span>
            <span className={cn("h-1.5 w-1.5 rounded-full", status === "ok" ? "bg-success" : status === "error" ? "bg-destructive" : "bg-input")} aria-hidden />
          </button>
        </div>
      </aside>

      {/* ---------------------------------------------------------- main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
          <button
            type="button"
            onClick={() => setSidebar((v) => !v)}
            aria-label="プロジェクト一覧"
            aria-expanded={sidebar}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <PanelLeft className="h-[18px] w-[18px]" aria-hidden />
          </button>
          <h1 className="min-w-0 flex-1 truncate text-[15px] font-semibold tracking-tight">{hero ? "" : project.name}</h1>
          {!hero ? (
            <div role="tablist" className="inline-flex rounded-full bg-muted p-1 md:hidden">
              {([
                ["chat", MessageSquare],
                ["work", Eye],
              ] as const).map(([id, Icon]) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={mobileView === id}
                  aria-label={id === "chat" ? "チャット" : "プレビュー"}
                  onClick={() => setMobileView(id)}
                  className={cn("inline-flex h-8 w-10 items-center justify-center rounded-full transition-colors", mobileView === id ? "bg-card shadow-soft" : "text-muted-foreground")}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </button>
              ))}
            </div>
          ) : null}
          <button type="button" onClick={addProject} className="hidden h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-colors hover:bg-muted sm:inline-flex">
            <Plus className="h-3.5 w-3.5" aria-hidden />
            新規
          </button>
        </header>

        {hero ? (
          <div className="vibe-glow relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 pb-16">
            <div className="w-full max-w-2xl">
              <h2 className="mb-7 text-center text-3xl font-semibold tracking-tight sm:text-4xl">何を作りますか？</h2>
              {composer(true)}
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} type="button" onClick={() => send(s)} className="h-9 rounded-full border bg-card/70 px-4 text-[13px] font-medium backdrop-blur transition-colors hover:bg-card">
                    {s}
                  </button>
                ))}
              </div>
              {status === "error" ? (
                <button type="button" onClick={() => setSettingsOpen(true)} className="mx-auto mt-5 flex max-w-full items-center gap-2 text-center text-[13px] text-muted-foreground hover:text-foreground">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" aria-hidden />
                  <span className="truncate">{statusMsg}</span>
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <section className={cn("min-w-0 flex-col md:flex md:w-[26rem] md:shrink-0 md:border-r lg:w-[30rem]", mobileView === "chat" ? "flex w-full" : "hidden")} aria-label="チャット">
              <Chat
                messages={messages}
                running={running && runningId === project.id}
                onUndo={undo}
                onOpenDiff={(id, path) => {
                  setDiffMsgId(id);
                  setDiffFocus(path);
                  setTab("diff");
                  setMobileView("work");
                }}
              />
              <div className="shrink-0 px-4 pb-4">
                <div className="mx-auto max-w-2xl">{composer(false)}</div>
              </div>
            </section>
            <section className={cn("min-w-0 flex-1 md:flex", mobileView === "work" ? "flex" : "hidden")} aria-label="ワークスペース">
              <WorkPanel
                name={project.name}
                files={files}
                running={running && runningId === project.id}
                tab={tab}
                onTab={setTab}
                activeFile={activeFile}
                onActiveFile={setActiveFile}
                onEdit={(path, content) => patch(project.id, (p) => ({ ...p, files: { ...p.files, [path]: content }, updatedAt: Date.now() }))}
                onCreate={(path) => patch(project.id, (p) => ({ ...p, files: { ...p.files, [path]: "" }, updatedAt: Date.now() }))}
                onDelete={(path) =>
                  patch(project.id, (p) => {
                    const next = { ...p.files };
                    delete next[path];
                    return { ...p, files: next, updatedAt: Date.now() };
                  })
                }
                diffMsg={diffMsg}
                diffFocus={diffFocus}
                onShare={() => openCompose({ text: `「${project.name}」をLime2のコードで作りました` })}
              />
            </section>
          </div>
        )}
      </div>

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} settings={settings} onChange={setSettings} models={models} status={status} statusMsg={statusMsg} checking={checking} onCheck={check} />
    </div>
  );
}
