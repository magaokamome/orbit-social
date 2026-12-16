export function cn(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export function short(n: number): string {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M";
  if (n >= 10_000) return (n / 10_000).toFixed(1).replace(/\.0$/, "") + "万";
  if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
  return String(n || 0);
}

export function timeAgo(value: string): string {
  const then = new Date(value).getTime();
  const minutes = Math.max(0, Math.floor((Date.now() - then) / 60000));
  if (minutes < 1) return "たった今";
  if (minutes < 60) return `${minutes}分`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}時間`;
  if (minutes < 10080) return `${Math.floor(minutes / 1440)}日`;
  return new Intl.DateTimeFormat("ja-JP", { month: "short", day: "numeric" }).format(new Date(then));
}

export function fullDate(value: string): string {
  return new Intl.DateTimeFormat("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function monthYear(value: string): string {
  if (!value) return "";
  return new Date(value).toLocaleDateString("ja-JP", { year: "numeric", month: "long" });
}

export function safeImageUrl(value?: string | null): string {
  const raw = String(value || "").trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

export function safeExternalUrl(value?: string | null): string {
  let raw = String(value || "").trim();
  if (!raw) return "";
  if (!/^https?:\/\//i.test(raw)) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return "";
    raw = "https://" + raw;
  }
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "";
  } catch {
    return "";
  }
}

/** ユーザーIDから決まるアバターの色相（画像未設定時の背景に使用） */
export function avatarHue(id: string): number {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum = (sum * 31 + id.charCodeAt(i)) % 360;
  return sum;
}

export type TextToken =
  | { type: "text"; value: string }
  | { type: "link"; value: string; href: string; tail: string }
  | { type: "tag"; value: string }
  | { type: "mention"; value: string };

export function tokenizeText(text: string): TextToken[] {
  const re = /(https?:\/\/[^\s<]+|#[\p{L}\p{N}_]+|@[a-zA-Z0-9_]+)/gu;
  const out: TextToken[] = [];
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text))) {
    if (match.index > last) out.push({ type: "text", value: text.slice(last, match.index) });
    const token = match[0];
    if (/^https?:\/\//i.test(token)) {
      const clean = token.replace(/[.,!?;:)\]}、。]+$/, "");
      const href = safeExternalUrl(clean);
      if (href) out.push({ type: "link", value: clean, href, tail: token.slice(clean.length) });
      else out.push({ type: "text", value: token });
    } else if (token.startsWith("#")) {
      out.push({ type: "tag", value: token });
    } else {
      out.push({ type: "mention", value: token });
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ type: "text", value: text.slice(last) });
  return out;
}

export function pollRemainingLabel(expiresAt: string | null): string {
  const expiry = Date.parse(expiresAt || "");
  if (!Number.isFinite(expiry) || expiry <= Date.now()) return "投票終了";
  const remaining = expiry - Date.now();
  if (remaining >= 86400000) return `残り${Math.ceil(remaining / 86400000)}日`;
  if (remaining >= 3600000) return `残り${Math.ceil(remaining / 3600000)}時間`;
  return "残り1時間未満";
}
