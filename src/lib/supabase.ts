import { createClient } from "@supabase/supabase-js";

// publishable key は公開用です。secret / service_role キーは絶対にブラウザへ置かないでください。
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL ?? "https://rwcsylijgplezbtpuicn.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? "sb_publishable_IlmiyXzRFEq66c8kifAESg_nphbhmYE";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export function supaMessage(error: unknown): string {
  if (!error) return "";
  const e = error as { code?: string; message?: string };
  if (e.code === "23505") return "すでに登録されています。";
  if (e.code === "42501" || e.code === "PGRST301") return "この操作を行う権限がありません。ログイン状態を確認してください。";
  if (e.message === "Invalid login credentials") return "メールアドレスまたはパスワードが正しくありません。";
  if (e.message === "Failed to fetch") return "通信に失敗しました。ネットワーク状態を確認してください。";
  return e.message || "処理に失敗しました。時間をおいて再度お試しください。";
}
