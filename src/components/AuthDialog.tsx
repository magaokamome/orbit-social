"use client";

import { useState, type FormEvent } from "react";
import { supabase, supaMessage } from "@/lib/supabase";
import { Brand, Button, Dialog, Field, Input } from "./ui";
import { useApp } from "./app-context";

export function AuthDialog() {
  const { authMode, openAuth, closeAuth, toast } = useApp();
  const signup = authMode === "signup";
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setInfo("");
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") || "").trim();
    const password = String(fd.get("password") || "");
    setBusy(true);
    try {
      if (signup) {
        const username = String(fd.get("username") || "").trim().toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new Error("ユーザー名は3〜20文字の英数字と_で入力してください。");
        const displayName = String(fd.get("display_name") || username).trim();
        const res = await supabase.auth.signUp({
          email,
          password,
          options: { data: { username, display_name: displayName }, emailRedirectTo: window.location.origin + "/" },
        });
        if (res.error) throw res.error;
        if (res.data.session) {
          closeAuth();
          toast("アカウントを作成しました", "success");
        } else {
          setInfo("確認メールを送信しました。メール内のリンクで認証してから、ログインしてください。");
        }
      } else {
        const res = await supabase.auth.signInWithPassword({ email, password });
        if (res.error) throw res.error;
        closeAuth();
        toast("ログインしました", "success");
      }
    } catch (err) {
      setError(supaMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={closeAuth} title={signup ? "アカウントを作成" : "ログイン"} size="sm">
      <div className="px-6 pb-6 pt-5">
        <Brand className="mb-4" />
        <h3 className="text-2xl font-extrabold tracking-tight">{signup ? "Lime2をはじめよう" : "おかえりなさい"}</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {signup ? "メールアドレスで無料のアカウントを作成できます。" : "メールアドレスとパスワードでログインします。"}
        </p>
        <form key={authMode} onSubmit={onSubmit} className="mt-5 space-y-4" noValidate={false}>
          {signup ? (
            <>
              <Field label="表示名">{(id) => <Input id={id} name="display_name" required maxLength={50} autoComplete="name" data-autofocus />}</Field>
              <Field label="ユーザー名" hint="3〜20文字の英数字と _ が使えます">
                {(id) => <Input id={id} name="username" required maxLength={20} pattern="[A-Za-z0-9_]{3,20}" autoComplete="username" />}
              </Field>
            </>
          ) : null}
          <Field label="メールアドレス">
            {(id) => <Input id={id} name="email" type="email" required autoComplete="email" data-autofocus={!signup || undefined} />}
          </Field>
          <Field label="パスワード" hint={signup ? "8文字以上で入力してください" : undefined}>
            {(id) => <Input id={id} name="password" type="password" required minLength={8} autoComplete={signup ? "new-password" : "current-password"} />}
          </Field>
          {error ? (
            <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">
              {error}
            </p>
          ) : null}
          {info ? (
            <p role="status" className="rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-foreground">
              {info}
            </p>
          ) : null}
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {signup ? "アカウントを作成" : "ログイン"}
          </Button>
        </form>
        <p className="mt-5 text-center text-sm text-muted-foreground">
          {signup ? "すでにアカウントをお持ちですか？" : "アカウントをお持ちでない方は"}{" "}
          <button
            type="button"
            className="font-semibold text-link underline-offset-4 hover:underline"
            onClick={() => {
              setError("");
              setInfo("");
              openAuth(signup ? "signin" : "signup");
            }}
          >
            {signup ? "ログイン" : "新規登録"}
          </button>
        </p>
      </div>
    </Dialog>
  );
}
