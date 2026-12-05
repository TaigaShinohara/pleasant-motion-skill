# Pleasant Motion Skill — 気持ちのいいアニメーションにする

アプリ／Web の動きを「気持ちよく」するための、AI エージェント向けスキルです。

> **芯：** 気持ちよさは目的、バネは手段。動かす前に「この動きは何を伝えるか」を決め、伝え終わったら静かに止まる。

## できること

- 画面の「変わるもの」を棚卸しし、各変化に**意味**（状態変化／因果／空間の連続／フィードバック／喜び）を割り当てる。意味が付かない変化は「動かさない」と決める。
- **7原則**（意味が先／連続性／即応／自然な着地／中断可能／節度／静けさの尊重）で設計・審査する。
- 手段を選ぶ：連続的に追随する動き＝バネ、再生し切る一発＝イージング（CSS／View Transitions）、小さな変化＝動かさない。
- **トークン**で画面間の一貫性を担保する。バネは整定時間・行き過ぎ量・各プラットフォームの換算値つき。
- **納品前ゲート10項目**を、可能なものは**数値で**検証する（Playwright の測定スクリプト付き）。

## 構成

```
skills/pleasant-motion-skill/
├── SKILL.md                      本体（原則・手段・トークン・ゲート）
├── skill.yaml                    レジストリ用メタデータ
├── assets/spring.mjs             解析解バネ + rAFループ（依存ゼロ）
├── references/
│   ├── spring-recipes.md         指標・使い方・換算（Compose/Flutter/SwiftUI）・ドラッグ
│   ├── web-platform.md           CSS / linear() / View Transitions / reduced-motion
│   └── morph.md                  形モーフ専用（必要なときだけ）
├── scripts/
│   ├── spring-metrics.mjs        整定時間・行き過ぎ・換算・linear() 生成
│   ├── test-spring.mjs           実装のセルフチェック
│   └── probe-motion.mjs          ページの動きを測るプローブ（Playwright）
└── examples/demo.html            ピル／数字＋棒／カードから育つダイアログ
```

## インストール

`skills/pleasant-motion-skill/` フォルダを、利用するエージェントのスキルディレクトリ（例：プロジェクトの `.claude/skills/`）へコピーします。`SKILL.md` 冒頭の frontmatter（`name` / `description`）が登録情報です。`name` はディレクトリ名と一致しています。

## 使い方

> `pleasant-motion-skill` を使って、この画面のアニメーションを気持ちよくして。意味のない動きは削って。

> このダイアログの開閉、なんか気持ち悪い。原則に沿って見直して。

## 検証（任意・Web）

要 Node.js 18+。`probe-motion.mjs` のみ Playwright が必要です。

```bash
cd skills/pleasant-motion-skill
node scripts/test-spring.mjs        # 実装のセルフチェック
node scripts/spring-metrics.mjs     # トークンの整定時間・行き過ぎ・換算
node scripts/probe-motion.mjs examples/demo.html --trigger "[data-tab='2']" --watch "#pill"
```

## 状態と範囲

- 版：1.1.0。変更点は `CHANGELOG.md`。
- 測定スクリプトの検証環境は Chromium のみ。ネイティブ（Compose／Flutter／SwiftUI）は換算値と閾値を提供し、測定は各環境のツールで行います。
- 実機でしか分からない体感（触り心地）は、このスキルでは判定しません。

## ライセンス

MIT License（`LICENSE`）。第三者の表記は `THIRD_PARTY_NOTICES.md`（Fluid、MIT）を参照してください。
