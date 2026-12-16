export type Files = Record<string, string>;

export type Change = { path: string; status: "new" | "edit"; added: number; removed: number };

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  changes?: Change[];
  /** 変更前の内容（null は新規ファイル）。元に戻す用 */
  prev?: Record<string, string | null>;
  reverted?: boolean;
  error?: string;
};

export type Project = {
  id: string;
  name: string;
  files: Files;
  messages: ChatMessage[];
  updatedAt: number;
};

export type PresetId = "ollama" | "lmstudio" | "llamacpp" | "custom";

export type LlmSettings = {
  preset: PresetId;
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
};

export type LlmMessage = { role: "system" | "user" | "assistant"; content: string };
