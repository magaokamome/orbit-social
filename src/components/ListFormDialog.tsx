"use client";

import { useState } from "react";
import type { ListItem } from "@/lib/types";
import { useApp } from "./app-context";
import { Button, Dialog, Field, Input, Textarea } from "./ui";

export function ListFormDialog({ list, onClose }: { list?: ListItem; onClose: () => void }) {
  const { saveList } = useApp();
  const [name, setName] = useState(list?.name ?? "");
  const [description, setDescription] = useState(list?.description ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <Dialog
      open
      onClose={onClose}
      title={list ? "リストを編集" : "新しいリスト"}
      footer={
        <div className="flex justify-end">
          <Button
            loading={busy}
            disabled={!name.trim()}
            onClick={async () => {
              setBusy(true);
              const ok = await saveList({ id: list?.id, name, description });
              setBusy(false);
              if (ok) onClose();
            }}
          >
            {list ? "保存" : "作成する"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 p-4">
        <Field label="リスト名">{(id) => <Input id={id} data-autofocus value={name} maxLength={40} placeholder="例：デザイン関連" onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="説明">{(id) => <Textarea id={id} value={description} maxLength={160} placeholder="このリストについて" onChange={(e) => setDescription(e.target.value)} />}</Field>
      </div>
    </Dialog>
  );
}
