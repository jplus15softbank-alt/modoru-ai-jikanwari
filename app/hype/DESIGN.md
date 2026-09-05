# DESIGN.md — MEN'S salon HYPE 枚方

## 採用したデザイン

- 出典: [getdesign.md](https://getdesign.md/design-md) の **Nike**（`design-md/nike`）
- 参照URL: https://getdesign.md/nike/design-md

## 選定理由

getdesign.md の70件超のDESIGN.mdから、メンズ専門サロンのHPとして次の理由でNikeを選定した。

1. **写真が主役、UIは黙る**。サロンHPで説得力を持つのはスタイル写真とスタイリストの顔で、
   装飾ではない。Nikeのシステムは「編集的な写真＋極端に禁欲的なchrome」であり、
   写真枠を差し替えるだけで完成度が上がる構造になっている。
2. **極端なタイポグラフィのコントラスト**。96pxの大文字ディスプレイと12〜16pxのUIテキストの
   二層構造は、メンズサロンの「強さ・鮮度」をロゴや装飾なしに出せる。
3. **黒／白／グレー1色のみ**。20代前後の男性客層に合うストリート寄りの硬質さが出せ、
   かつ写真の色が濁らない。
4. **ピル型CTAと0px角丸カードの対比**。予約導線（ピル）だけが視覚的に浮くので、
   「WEB予約」への到達が明快になる。

## 適用したトークン

| 種別 | 値 |
|---|---|
| ink / canvas / soft-cloud | `#111111` / `#ffffff` / `#f5f5f5` |
| text mute / stone | `#707072` / `#9e9ea0` |
| hairline / hairline-soft | `#cacacb` / `#e5e5e5` |
| sale | `#d30005` |
| spacing | 2 / 4 / 8 / 12 / 18 / 24 / 30 / 48（8pxベース） |
| rounded | 0（カード）/ 24（検索）/ 30（CTAピル）/ 9999（ドット） |
| display | 96px相当・line-height 0.9・大文字 |
| heading-xl / lg / md | 32 / 24 / 16px・weight 500 |
| body / caption / utility | 16 / 14・12 / 9px |
| elevation | ドロップシャドウなし。1px hairlineとinset線のみ |

フォントはDESIGN.mdの代替指定に従い、ディスプレイに **Bebas Neue**、UIに **Inter** を採用。
日本語は **Noto Sans JP**（900をディスプレイ、400/500を本文）で受けている。

実装は `app/hype/hype.css` に `.hype` スコープで閉じてあり、
「もどる」本体のテーマ（`app/globals.css`）には影響しない。

## 未確定の項目

`app/hype/content.ts` 冒頭のコメント参照。写真枠・料金・電話番号が差し替え待ち。
