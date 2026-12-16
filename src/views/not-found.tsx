import { Compass } from "lucide-react";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <PageHeader title="ページが見つかりません" back="/" />
      <EmptyState
        icon={<Compass className="h-7 w-7" aria-hidden />}
        title="ページが見つかりません"
        description="URLが間違っているか、ページが移動・削除された可能性があります。"
        action={<LinkButton href="/">ホームへ戻る</LinkButton>}
      />
    </>
  );
}
