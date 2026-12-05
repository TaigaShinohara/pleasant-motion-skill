# Changelog

## Unreleased

### 変更（スキル名の統一）
- スキル名の規則を「単語の区切りは `-`、末尾は `-skill`、名前から用途が分かること」に統一した。`name`・ディレクトリ名・参照を次のとおり改名。
  - `pleasant-motion` → `pleasant-motion-skill`
- 導入済みの旧名フォルダは残るため、手動で削除するか skills-updater（旧名の自動削除に対応）で更新する。

## 1.1.0 - 2026-12-05

厳格レビューを受けた全面改訂。

### 変更（破壊的）
- スキル名・ディレクトリを `pleasant_motion` → `pleasant-motion` に変更（Agent Skills 仕様：小文字・数字・ハイフン、`name` とディレクトリ名の一致）。
- `references/spring-and-morph.md` を `spring-recipes.md`・`web-platform.md`・`morph.md` に分割。

### 修正
- 数値の自己矛盾を解消：400ms 予算の指標を「2% 整定時間」に定義し、全バネトークンに実測の整定時間・行き過ぎを併記。ゲート4（跳ね返り）を「日常 2% 以内・2回目のピークなし」に再定義。
- 原則の一覧を7か条に一本化（description と README の不一致を解消）。「1系統」を「1つの意味」と定義。
- 手段の選び方：「割り込まれうる＝バネ」（ほぼ全部該当してしまう）を「目標が連続的・頻繁に変わる／勢いを渡す＝バネ」に修正。
- reduced-motion を「全部消す」から「縮める」（移動系を即着地、フェード・色は残す）へ。
- 「解析解だから震えない」という不正確な説明を訂正（震えないのは減衰 z。解析解はフレームレート非依存性の根拠）。
- 「バネは CSS に無い」を訂正し、`linear()` による近似と制約（速度を引き継げない）を追記。
- Flutter の damping が比ではなく絶対値である点を明記（`withDampingRatio` を案内）。

### 追加
- 実装 `assets/spring.mjs`（入力検証、単位つき precision、dt の頭打ち、reduced-motion／可視性対応、割り込み時の速度引き継ぎ）。
- 測定：`scripts/spring-metrics.mjs`（整定時間・行き過ぎ・Compose/Flutter/SwiftUI 換算・`linear()` 生成）、`scripts/test-spring.mjs`（8項目）、`scripts/probe-motion.mjs`（開始遅延・行き過ぎ・整定・位置の連続性・割り込み受理・合成プロパティのみか・reduced-motion・アイドル時の静けさ）。
- `examples/demo.html`（公開デモ。ゲートの実測対象）。
- トークンに `motion.exit`、`ease.out` の具体値、バネの換算表を追加。
- Web の手段（View Transitions、`@starting-style`、FLIP、合成のみで動かす方法）、ドラッグ（速度の引き継ぎ・ラバーバンド）を追記。
- `THIRD_PARTY_NOTICES.md`（Fluid の MIT 全文）。

### 削除
- 個人的な前提・私的プロジェクト名・リポジトリに存在しない他スキルへの参照・存在しない更新スクリプトへの言及。`metadata.origin`。
- 形モーフの「実装正本」という表現（実装コードは無かったため、上流の要約であることを明記）。

## 1.0.0 - 2026-11-29

初版公開。
