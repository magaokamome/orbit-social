# Lime2（リニューアル版）

Twitter風の操作感を持つSNS「Lime2」。Claudeによるリニューアル版のUIを、GitHub Pagesで配信できるVite + Reactの静的SPAとして構成しています。バックエンドは既存Supabase（Auth / PostgreSQL / Realtime / RPC）を継続利用します。

公開URL: https://magaokamome.github.io/orbit-social/
元リポジトリ: https://github.com/magaokamome/orbit-social

## ページ

- ホーム、検索・トレンド
- 投稿詳細、プロフィール、フォロワー / フォロー中
- 通知、ダイレクトメッセージ
- ブックマーク、リスト、アカウント設定
- 利用規約、プライバシー、Cookie、アクセシビリティ、サービス情報

## 技術構成

- Vite + React + TypeScript + Tailwind CSS
- React Router（GitHub Pagesのサブパスと動的URLに対応）
- Supabase Auth / Database / Realtime / RPC
- Supabase URLと公開用 publishable key は `src/lib/supabase.ts` の既存値を使用。必要に応じて `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` をビルド時に設定できます。
- secret / service_role キーはブラウザへ置かないでください。

## ローカル開発

```bash
npm install
npm run dev
```

本番ビルド:

```bash
npm run typecheck
npm run build
```

GitHub Pagesはサーバーサイド処理を実行できないため、アプリ全体を静的SPAとしてビルドします。`404.html` を同じSPAの入口として配置し、プロフィールや投稿などの動的URLを直接開いた場合もReact Routerで表示します。

## データベース

既存のSupabaseプロジェクトと `supabase/migrations/` は維持します。このリニューアルの反映に伴うDBの再作成・破壊的マイグレーションはありません。
