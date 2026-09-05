# Claude Code handoff: もどる｜崩れても戻れるAI時間割

## Product

日本向けの「崩れても戻るAI時間割」MVP。自然言語で今日やることを入力し、現在時刻・固定予定・柔軟な時間帯・所要時間・優先度をもとに一日の時間割を生成する。予定が崩れた場合は、ユーザーを責めずに現在時刻から残りだけを再構築する。

公開中URL（所有者限定）:
https://modoru-ai-jikanwari.j-plus-15-softbank.chatgpt.site/

現在の公開ソース: commit `f0957ce`（Sites version 10）

## Stack

- React 19 / TypeScript
- Vinext / Vite
- Cloudflare Workers
- Cloudflare D1
- Tailwind CSS
- shadcn components
- lucide-react icons

## Commands

```bash
npm run dev
npm run build
npm run start
npm run lint
npm run format
npm run db:generate
```

変更後は最低限、以下を実行する。

```bash
npx oxfmt app/page.tsx app/api/planner/route.ts lib/planner-db.ts db/schema.ts
npx oxlint app/page.tsx app/api/planner/route.ts lib/planner-db.ts db/schema.ts
npm run build
```

## Important files

- `app/page.tsx`: 画面、入力解析、時間割生成、NOW、組み直し、各ダイアログ
- `app/api/planner/route.ts`: D1の読み書きと入力値のサニタイズ
- `lib/planner-db.ts`: D1 binding、実行時のテーブル初期化
- `db/schema.ts`: Drizzle schema
- `drizzle/`: Sites公開時に適用するSQL migration
- `.openai/hosting.json`: Sites projectとD1 binding

## Current features

- 自然言語から今日の時間割を生成
- 優先度（大事・通常・あとで）を入力後に選択
- 固定予定
  - `ランチ 絶対12時 60分`
  - `テニス19:00〜20:00`
- 柔軟予定
  - `読書 昼ごろならいつでも 30分`
  - `12:00〜14:00の間に ランチ 30分`
- 入力確認欄と時間割上に「固定・柔軟・おまかせ」を表示
- NOW画面、完了、15分延長、スキップ、直前操作の取り消し
- 「予定、崩れた？」から理由を選んで再構築
- 再構築後に短縮・時刻移動・翌日送りの理由を予定ごとに表示
- 今日の時間割と操作後状態をD1へ自動保存・復元
- 昨日の未完了を今日へ持ってくる提案
- 今週やること箱（日付未定タスク）
- よく使う予定、繰り返し予定、一日の活動時間
- 翌日にまたがる活動時間（例: 12:00〜翌4:00）

## Data model

- `planner_items`: よく使う予定・繰り返し予定
- `planner_settings`: 一日の開始・終了時刻
- `daily_plans`: 日付ごとの入力文と時間割JSON
- `weekly_tasks`: 月曜日の日付を`week_key`にした今週箱

最新migration:

- `0001_daily_plans.sql`
- `0002_weekly_tasks.sql`

このWindows環境では`drizzle-kit generate`が `uv_os_get_passwd returned ENOMEM` で失敗したことがある。その際はSQLとsnapshot/journalを整合させて追加している。schema変更時は生成結果または手動migrationを必ず検査すること。

## Behavioral invariants

以下は過去に修正済みのため、壊さないこと。

- `テニス21:00〜22:00` のように予定名と時刻の間に空白がなくても認識する。
- `テニス 19:00〜20:00` を19:30に生成した場合、完了扱いにしない。進行中として扱う。
- `12:00 ランチ` を17:00に生成した場合、過去の固定予定として完了扱いにする。
- 保存候補は `21:00 テニス 60分 固定` のように正規化して表示する。
- `12:00〜翌4:00` のような夜型設定では、翌朝の終了時刻まで同じ日の時間割を維持する。
- 取り組み中として表示されたカード全体をタップするとNOWへ移動する。
- NOWから戻ると「今日やること」入力欄ではなく「今日の時間割」へ戻る。
- よく使う予定と今週箱の削除は、通信完了を待たず画面上で即時に消す。失敗時のみ戻す。
- 初期入力欄は空。例文はplaceholderのみ。
- 未達を責める文言を使わない。

## Scope boundaries

現段階では次を追加しない方針。

- Google Calendar連携
- SNS機能
- 高度な分析
- 一週間分の自動割り振り

新機能を追加する前に、日常利用で「今日を組む」「崩れたら戻す」が成立するかを優先して検証する。

## Git and deployment

- 作業開始時に必ず`git status`を確認し、ユーザーの未コミット変更を保持する。
- `git reset --hard`や無関係な変更の破棄をしない。
- 公開サイトは所有者限定。アクセス設定を勝手に変更しない。
- Claude Code側では実装・検査・commitまで行う。
- Sitesへの本番公開にはCodexのSites connectorが必要。Claude Codeで変更した後、ユーザーがCodexへ戻り「反映して」と依頼すれば公開できる。

## How to continue

ユーザーの次の依頼を最優先する。最初に関連コードと現在の`git status`を確認し、既存UIの色・余白・日本語トーンを維持して、必要最小限の変更を実装する。完了時は、何を変えたか、何を確認したか、Sitesへの公開が未実施ならその旨を日本語で簡潔に伝える。

## 追加プロダクト: そだつ（`/grow`）

同じリポジトリ内に、別プロダクトのMVPを `/grow` として同居させている。時間割アプリ（`/`）とはデータもUIも共有しない。

- 目的: 現実の行動を記録すると、分身キャラクターの能力・レベル・見た目が育つ体験の検証
- 認証なし。状態は `localStorage`（キー `modoru.grow.v1`）に保存
- `proxy.ts` で `/grow` と `/api/grow` をログイン不要の公開パスにしている
- 能力値は 知性・体力・創造性・社交性・勇気・継続力 の6つ、0〜100、初期値10
- 必要XPは `80 + level * 20`。Lv1〜4→第1段階、Lv5〜9→第2段階、Lv10〜→第3段階
- 解析は `ANTHROPIC_API_KEY` → `OPENAI_API_KEY` → ルールベースの順にフォールバック
- 1回の入力で 能力合計+40 / 単項+15 / 60XP を超えないよう、サーバー側で必ず正規化する
- キャラクターは `components/grow/CharacterArt.tsx` のインラインSVG。3段階とも同じ骨格を使う

このMVPで実装しない: SNS、フレンド、ランキング、課金、ガチャ、外部ヘルス連携、写真解析、AIチャット、クエスト提案、複数キャラクター、バトル。

なお、現在の実運用スタックはNext.js / Supabase / Vercelで、本ドキュメント上部のCloudflare D1に関する記述は過去の構成の名残である。
