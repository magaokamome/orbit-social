import type { LlmMessage, LlmSettings, PresetId } from "./types";

export const PRESETS: Record<PresetId, { label: string; baseUrl: string }> = {
  ollama: { label: "Ollama", baseUrl: "http://localhost:11434/v1" },
  lmstudio: { label: "LM Studio", baseUrl: "http://localhost:1234/v1" },
  llamacpp: { label: "llama.cpp", baseUrl: "http://localhost:8080/v1" },
  custom: { label: "カスタム", baseUrl: "" },
};

export const DEFAULT_SETTINGS: LlmSettings = {
  preset: "ollama",
  baseUrl: PRESETS.ollama.baseUrl,
  model: "",
  apiKey: "",
  temperature: 0.2,
};

function base(s: LlmSettings): string {
  return s.baseUrl.trim().replace(/\/+$/, "");
}

function headers(s: LlmSettings): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  if (s.apiKey.trim()) h.Authorization = `Bearer ${s.apiKey.trim()}`;
  return h;
}

export function llmErrorMessage(e: unknown): string {
  if (e instanceof DOMException && e.name === "AbortError") return "停止しました";
  const msg = e instanceof Error ? e.message : String(e);
  if (e instanceof TypeError || /failed to fetch|load failed|networkerror/i.test(msg)) {
    return "接続できません。サーバーの起動とCORS設定（Ollamaは OLLAMA_ORIGINS=*）を確認してください。";
  }
  return msg;
}

export async function listModels(s: LlmSettings, signal?: AbortSignal): Promise<string[]> {
  if (!base(s)) throw new Error("URLを入力してください");
  const res = await fetch(`${base(s)}/models`, { headers: headers(s), signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { data?: { id: string }[]; models?: { name?: string; id?: string }[] };
  const ids = (json.data ?? []).map((m) => m.id);
  if (!ids.length && json.models) json.models.forEach((m) => ids.push(m.id || m.name || ""));
  return ids.filter(Boolean).sort();
}

export async function streamChat(opts: {
  settings: LlmSettings;
  messages: LlmMessage[];
  signal: AbortSignal;
  onText: (full: string) => void;
}): Promise<string> {
  const { settings, messages, signal, onText } = opts;
  const res = await fetch(`${base(settings)}/chat/completions`, {
    method: "POST",
    headers: headers(settings),
    signal,
    body: JSON.stringify({ model: settings.model, messages, stream: true, temperature: settings.temperature }),
  });
  if (!res.ok) {
    let detail = "";
    try {
      detail = (await res.text()).slice(0, 200);
    } catch {}
    throw new Error(`HTTP ${res.status} ${detail}`.trim());
  }
  if (!res.body) throw new Error("ストリームを受信できません");
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  let full = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let idx: number;
    while ((idx = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, idx).trim();
      buf = buf.slice(idx + 1);
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;
      try {
        const j = JSON.parse(data) as { choices?: { delta?: { content?: string }; message?: { content?: string } }[]; error?: { message?: string } };
        if (j.error?.message) throw new Error(j.error.message);
        const piece = j.choices?.[0]?.delta?.content ?? j.choices?.[0]?.message?.content ?? "";
        if (piece) {
          full += piece;
          onText(full);
        }
      } catch (err) {
        if (err instanceof SyntaxError) continue;
        throw err;
      }
    }
  }
  return full;
}
