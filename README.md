# もどる｜崩れても戻れるAI時間割（公開β）

予定が崩れても、現在時刻から「今やること」と残りの予定を組み直す日本語Webアプリです。

公開β版: https://modoru-ai-jikanwari.vercel.app

GitHub: https://github.com/jplus15softbank-alt/modoru-ai-jikanwari

公開β版は Next.js、Supabase Auth/Postgres、Vercel を前提にしています。ログインした利用者の予定・タスク・実績・学習データは `user_id` ごとに分離され、SupabaseのRow Level Security（RLS）でも本人以外からの読み書きを拒否します。

## そだつ（/grow）｜行動でキャラクターが育つMVP

`/grow` は、既存の時間割アプリとは独立して動く別プロダクトのMVPです。ログイン不要で、状態は端末内（localStorage）に保存されます。

体験のループ：

1. 「今日は何をした？」に、やったことを自由に書く
2. 解析が行動の意味を読みとる
3. 6つの能力値（知性・体力・創造性・社交性・勇気・継続力）とXPが増える
4. 成長演出が出る（数値のカウントアップ、レベルアップ、記憶、称号）
5. レベルに応じて相棒キャラクターの見た目が3段階で変わる

主なファイル：

- `app/grow/page.tsx`: 画面の切り替えと記録の流れ
- `app/api/grow/analyze/route.ts`: 行動解析API（AI＋ルールベースのフォールバック）
- `lib/grow/analysis.ts`: 評価ルールと、増分・XPの上限を守る正規化
- `lib/grow/state.ts`: 保存・復元、称号のマイルストーン、連続記録日数
- `lib/grow/leveling.ts`: 必要XP（`80 + level * 20`）とキャラクターの段階
- `components/grow/`: オンボーディング、ホーム、成長演出、履歴、プロフィール、キャラクター

解析の切り替え：

- `ANTHROPIC_API_KEY` があれば構造化出力でAI解析
- 無ければ `OPENAI_API_KEY`
- どちらも無い、または呼び出しに失敗した場合はルールベース解析にフォールバック

AIが返した値も、必ずサーバー側で1回あたりの合計40ポイント・1能力15ポイント・60XPの上限に収めます。


## 構成

- Next.js App Router / React / TypeScript
- Supabase Auth（メールアドレス＋パスワード）
- Supabase Postgres + RLS
- Vercel
- PWA（Chrome / Edgeでインストール可能）

主な場所：

- `app/login/`: ログイン・新規登録
- `app/api/planner/route.ts`: 認証済みユーザー専用の保存API
- `lib/supabase/`: サーバーセッション管理
- `supabase/migrations/`: テーブル・制約・RLS
- `public/manifest.webmanifest`, `public/sw.js`: PWA

## ローカル起動

必要環境は Node.js 20.9以上です。

```bash
cp .env.example .env.local
npm install
npm run dev
```

`.env.local` にSupabaseのProject URLとPublishable keyを設定し、`http://localhost:3000`を開きます。

## 1. GitHubへpushする手順

秘密情報がGit管理に含まれていないことを先に確認します。

```bash
git status
git grep -n "service_role\|sk-" -- . ':!package-lock.json'
git add .
git commit -m "Prepare public beta with Supabase auth"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/modoru-ai-jikanwari.git
git push -u origin main
```

GitHubで先に空のPublic repositoryを作成してください。`.env.local`、Supabase Secret key、OpenAI API keyは絶対にcommitしません。GitHubのPush protectionとDependabot alertsを有効にすることを推奨します。

## 2. Supabase側で必要な設定

1. Supabaseで新しいProjectを作成します。
2. SQL Editorで `supabase/migrations/202608310001_public_beta.sql` を実行します。Supabase CLIを使う場合は `supabase db push` でも構いません。
3. Authentication > Providers > Email を有効にします。
4. 公開βでは「Confirm email」を有効にすることを推奨します。
5. Authentication > URL Configurationに以下を設定します。
   - Site URL: `https://YOUR_VERCEL_DOMAIN`
   - Redirect URLs: `http://localhost:3000/auth/confirm`
   - Redirect URLs: `https://YOUR_VERCEL_DOMAIN/auth/confirm`
6. Project Settings > API（またはConnect画面）からProject URLとPublishable keyを取得します。

SQLは以下を実施します。

- `tasks`, `schedules`, `weekly_tasks`, `task_events`
- `task_estimates`, `daily_metrics`, `learning_settings`, `user_settings`
- 全テーブルに `user_id`
- `anon` 権限の剥奪
- `authenticated` に必要なCRUDのみ付与
- SELECT / INSERT / UPDATE / DELETEそれぞれに `auth.uid() = user_id` のRLS
- 所有者列を変更して他人へデータを移す操作の拒否

Supabaseの`service_role` / Secret keyはこのアプリでは使用しません。サーバーAPIもログイン利用者のCookieとPublishable keyで接続するため、RLSが常に適用されます。

## 3. Vercel側で必要な環境変数

VercelのProject Settings > Environment Variablesに設定します。

| 名前 | 公開範囲 | 必須 | 内容 |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | ブラウザから見える | 必須 | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | ブラウザから見える | 必須 | Supabase Publishable key（公開前提のキー） |
| `NEXT_PUBLIC_SITE_URL` | ブラウザから見える | 必須 | `https://YOUR_VERCEL_DOMAIN` |
| `OPENAI_API_KEY` | サーバーのみ | 将来のAI API利用時 | OpenAIの秘密鍵。`NEXT_PUBLIC_`を付けない |

Publishable keyは秘密鍵ではなく、RLSと組み合わせてブラウザ利用するためのキーです。Secret key、`service_role`、OpenAI API keyはブラウザ向け変数に設定しません。

## 4. 本番公開手順

1. VercelでAdd New > Projectを選び、GitHub repositoryをImportします。
2. Framework PresetがNext.js、Build Commandが`npm run build`であることを確認します。
3. 上記の環境変数をProduction / Preview / Developmentへ必要に応じて登録します。
4. Deployを実行します。
5. 発行されたURLをSupabaseのSite URL / Redirect URLsへ反映します。
6. URLを変えた場合は `NEXT_PUBLIC_SITE_URL` も更新してRedeployします。

現在の所有者限定版に保存されているCloudflare D1データは、Supabaseへ自動移行されません。公開βは安全のため新規データから開始します。既存データ移行が必要な場合は、所有者データだけをエクスポートして別途変換してください。

## 5. 公開後の動作確認項目

### 認証

- 未ログインで `/` を開くと `/login` へ移動する
- 新規登録後、確認メールからログインできる
- ログアウト後、戻るボタンで予定画面が再表示されない
- `/api/planner` を未ログインで開くと401になる

### ユーザー分離・RLS（最重要）

- テストユーザーAで予定を作成する
- シークレットウィンドウのテストユーザーBではAの予定が一件も見えない
- BのセッションからAの `user_id` を指定してもSELECT / UPDATE / DELETEできない
- Supabase Table Editorで全行に正しい `user_id` が入っている
- `anon` ロールで各テーブルを読み書きできない

### 主要機能

- 固定予定、柔軟予定、夜型の活動時間が保存・復元される
- 完了・途中終了・スキップ・再構築が保存される
- 実績イベントと学習データがユーザーごとに蓄積される
- 5件未満の実績では学習結果を強く反映しない
- 予定を変更して再読み込みしても同じ状態が復元される

### PC / スマホ / PWA

- Windows/macOSのChrome・Edgeでレイアウトが崩れない
- スマホ幅でもNOW、タイムライン、下部ナビが切れない
- Chrome / Edgeの「アプリをインストール」からPWA追加できる
- インストール版からログイン・保存・再読み込みできる
- Service Workerは認証APIや個人データをキャッシュしない

## セキュリティ上の設計

- すべてのPlanner APIで `supabase.auth.getUser()` を実行
- APIの全クエリで `user_id` を明示的に絞り込み（RLSとの二重防御）
- 認証・個人データ応答は `private, no-store`
- SupabaseのSecret key / service role不使用
- AIの秘密鍵をブラウザコードへ渡さない
- PWAは静的シェルだけをキャッシュし、`/api/` と `/auth/` を除外

脆弱性の報告方法は `SECURITY.md` を参照してください。
