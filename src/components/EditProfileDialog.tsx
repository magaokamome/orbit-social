"use client";

import { useState } from "react";
import { useApp } from "./app-context";
import { Button, Dialog, Field, Input, Textarea } from "./ui";

export function EditProfileDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { me, updateProfile } = useApp();
  const [name, setName] = useState(me?.name ?? "");
  const [handle, setHandle] = useState(me?.handle ?? "");
  const [bio, setBio] = useState(me?.bio ?? "");
  const [location, setLocation] = useState(me?.location ?? "");
  const [website, setWebsite] = useState(me?.website ?? "");
  const [busy, setBusy] = useState(false);

  if (!me) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="プロフィールを編集"
      footer={
        <div className="flex justify-end">
          <Button
            loading={busy}
            onClick={async () => {
              setBusy(true);
              const ok = await updateProfile({ name, handle, bio, location, website });
              setBusy(false);
              if (ok) onClose();
            }}
          >
            保存
          </Button>
        </div>
      }
    >
      <div className="space-y-4 p-4">
        <Field label="表示名">{(id) => <Input id={id} data-autofocus value={name} maxLength={50} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="ユーザー名" hint="3文字以上の英数字と _ が使えます">
          {(id) => <Input id={id} value={handle} maxLength={27} onChange={(e) => setHandle(e.target.value)} />}
        </Field>
        <Field label="自己紹介">{(id) => <Textarea id={id} value={bio} maxLength={160} rows={4} onChange={(e) => setBio(e.target.value)} />}</Field>
        <Field label="場所">{(id) => <Input id={id} value={location} maxLength={30} onChange={(e) => setLocation(e.target.value)} />}</Field>
        <Field label="ウェブサイト">{(id) => <Input id={id} value={website} maxLength={100} placeholder="example.com" onChange={(e) => setWebsite(e.target.value)} />}</Field>
        <p className="text-xs text-muted-foreground">画像のアップロードは現在利用できません（アイコン・ヘッダーはイニシャルと既定の背景で表示されます）。</p>
      </div>
    </Dialog>
  );
}
