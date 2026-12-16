import type { ChangeLike } from "./diff";
import type { ChatMessage, Files, LlmMessage } from "./types";

export const ENTRY = "index.html";

export const SYSTEM_PROMPT = `You are a coding agent inside a browser-based app builder.
Build small web apps with plain HTML, CSS and JavaScript. No build step. No external network resources.
Reply in the user's language with at most 2 short sentences.
To create or change files, output the COMPLETE new content of every changed file like this:
<file path="index.html">
...full file content...
</file>
Rules:
- Always write whole files. Never use placeholders such as "..." or "rest of code".
- The entry point is index.html. Link other files by relative path (style.css, script.js).
- Output only files that change.
- Do not wrap file content in markdown code fences.
- Make the UI clean, modern, minimal and responsive.`;

const THINK = /<think>[\s\S]*?(?:<\/think>|$)/g;

export type Parsed = { files: Files; text: string; writing: string | null };

export function cleanPath(raw: string): string | null {
  const p = raw.trim().replace(/\\/g, "/").replace(/^\.?\//, "");
  if (!p || p.length > 80) return null;
  if (p.split("/").some((seg) => seg === ".." || seg === "" || seg === ".")) return null;
  if (!/^[\w\-./ ]+$/.test(p)) return null;
  return p;
}

function unfence(c: string): string {
  const m = c.match(/^\s*```[\w+-]*[ \t]*\r?\n([\s\S]*?)(?:\r?\n[ \t]*```[ \t]*)?\s*$/);
  return m ? m[1] : c;
}

function normalize(c: string): string {
  return c.replace(/^\r?\n/, "").replace(/\s+$/, "") + "\n";
}

const LANG_DEFAULT: Record<string, string> = { html: "index.html", css: "style.css", js: "script.js", javascript: "script.js" };

export function parseOutput(raw: string): Parsed {
  const src = raw.replace(THINK, "");
  const files: Files = {};
  let writing: string | null = null;
  let text = "";
  let last = 0;
  let found = false;

  const re = /<file\s+path\s*=\s*["']([^"']+)["']\s*>([\s\S]*?)(<\/file>|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    found = true;
    text += src.slice(last, m.index);
    last = m.index + m[0].length;
    const p = cleanPath(m[1]);
    if (p) {
      files[p] = normalize(unfence(m[2]));
      if (!m[3]) writing = p;
    }
    if (m[0].length === 0) re.lastIndex++;
  }
  text += src.slice(last);

  if (!found) {
    // フォールバック: ```html のようなコードフェンスからファイルを推定
    const used = new Set<string>();
    let out = "";
    let pos = 0;
    const fre = /```([^\n`]*)\n([\s\S]*?)(```|$)/g;
    let f: RegExpExecArray | null;
    while ((f = fre.exec(src))) {
      const info = f[1].trim();
      let body = f[2];
      const lang = info.split(/[\s:]/)[0].toLowerCase();
      let path: string | null = null;
      const a = info.match(/(?:path|file|filename|title)\s*[=:]\s*["']?([^\s"']+)/i);
      if (a) path = a[1];
      if (!path) {
        const tok = info.split(/\s+/).find((t) => /^[\w\-./]+\.\w+$/.test(t));
        if (tok) path = tok;
      }
      if (!path) {
        const c = body.match(/^\s*(?:<!--|\/\/|\/\*|#)\s*(?:file(?:name)?|path)\s*:\s*([^\s>*]+)[^\n]*\n/i);
        if (c) {
          path = c[1];
          body = body.slice(c[0].length);
        }
      }
      if (!path && LANG_DEFAULT[lang] && !used.has(LANG_DEFAULT[lang])) path = LANG_DEFAULT[lang];
      const clean = path ? cleanPath(path) : null;
      if (clean) {
        used.add(clean);
        files[clean] = normalize(body);
        if (!f[3]) writing = clean;
        out += src.slice(pos, f.index);
        pos = f.index + f[0].length;
      }
      if (f[0].length === 0) fre.lastIndex++;
    }
    if (Object.keys(files).length) text = out + src.slice(pos);
    else text = src;
  }

  text = text.replace(/<f(?:i(?:l(?:e[^>]*)?)?)?$/, "").trim();
  return { files, text, writing };
}

/** 履歴用: ファイル本文を除いた要約 */
function summarize(content: string): string {
  const p = parseOutput(content);
  const names = Object.keys(p.files);
  return p.text + (names.length ? `\n(updated: ${names.join(", ")})` : "");
}

const MAX_CONTEXT = 30000;

export function buildMessages(files: Files, history: ChatMessage[], prompt: string): LlmMessage[] {
  const names = Object.keys(files);
  let used = 0;
  const blocks = names.map((n) => {
    const body = files[n];
    const room = Math.max(1500, Math.floor(MAX_CONTEXT / Math.max(1, names.length)));
    const cut = body.length > room ? body.slice(0, room) + "\n/* truncated */" : body;
    used += cut.length;
    return `<file path="${n}">\n${cut}\n</file>`;
  });
  const system = SYSTEM_PROMPT + (blocks.length ? `\n\nCurrent files:\n${blocks.join("\n")}` : "\n\nThe project is empty.");
  const msgs: LlmMessage[] = [{ role: "system", content: system }];
  for (const h of history.slice(-8)) {
    if (h.error && !h.content) continue;
    const c = h.role === "assistant" ? summarize(h.content) : h.content;
    if (c.trim()) msgs.push({ role: h.role, content: c });
  }
  msgs.push({ role: "user", content: prompt });
  void used;
  return msgs;
}

/* ---------------------------------------------------------------- Preview */

const BRIDGE = `<script>(function(){var s=function(l,a){try{parent.postMessage({__vibe:1,level:l,args:Array.prototype.map.call(a,function(x){try{return typeof x==='object'?JSON.stringify(x):String(x)}catch(e){return String(x)}})},'*')}catch(e){}};['log','info','warn','error'].forEach(function(k){var o=console[k];console[k]=function(){s(k,arguments);o.apply(console,arguments)}});window.addEventListener('error',function(e){s('error',[e.message])});window.addEventListener('unhandledrejection',function(e){s('error',[String(e.reason)])});})();</script>`;

export function previewEntry(files: Files): string | null {
  if (files[ENTRY] != null) return ENTRY;
  return Object.keys(files).find((f) => f.endsWith(".html")) ?? null;
}

export function buildPreview(files: Files): string | null {
  const entry = previewEntry(files);
  if (!entry) return null;
  let html = files[entry];
  const dir = entry.includes("/") ? entry.slice(0, entry.lastIndexOf("/") + 1) : "";
  const resolve = (href: string): string | null => {
    if (/^(?:[a-z]+:)?\/\//i.test(href) || href.startsWith("data:")) return null;
    const p = href.replace(/^\.\//, "").split("?")[0].split("#")[0];
    return files[dir + p] ?? files[p] ?? null;
  };
  html = html.replace(/<link\b[^>]*>/gi, (tag) => {
    if (!/rel\s*=\s*["']?stylesheet/i.test(tag)) return tag;
    const h = tag.match(/href\s*=\s*["']([^"']+)["']/i);
    const c = h ? resolve(h[1]) : null;
    return c != null ? `<style>\n${c}\n</style>` : tag;
  });
  html = html.replace(/<script\b([^>]*?)\bsrc\s*=\s*["']([^"']+)["']([^>]*)>\s*<\/script>/gi, (all, pre: string, src: string, post: string) => {
    const c = resolve(src);
    return c != null ? `<script${pre}${post}>\n${c.replace(/<\/script/gi, "<\\/script")}\n</script>` : all;
  });
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (h) => h + BRIDGE);
  return BRIDGE + html;
}

export function countChanges(prev: Record<string, string | null>, files: Files, diff: (a: string, b: string) => { added: number; removed: number }): ChangeLike[] {
  return Object.keys(prev).map((path) => {
    const before = prev[path];
    const after = files[path] ?? "";
    const d = diff(before ?? "", after);
    return { path, status: before == null ? ("new" as const) : ("edit" as const), added: d.added, removed: d.removed };
  });
}
