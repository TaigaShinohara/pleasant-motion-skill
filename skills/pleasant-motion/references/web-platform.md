# Web プラットフォームの手段（CSS / WAAPI / View Transitions）

対応状況は実装前に必ず対象ブラウザで確認する（MDN の互換性表・caniuse）。ここに書いたAPIは2026年時点の一般的な状況に基づくが、本リポジトリのテスト対象は Chromium のみ。

## 選び方
| やりたいこと | 第一候補 |
|---|---|
| 状態変化の一発（色・不透明度・小さな移動） | CSS `transition`（`transform`/`opacity`） |
| 画面・要素の入れ替え（空間の連続） | View Transitions API（同一文書：`document.startViewTransition()`） |
| 出現時の初期状態（`display` 切替含む） | `@starting-style` ＋ `transition-behavior: allow-discrete` |
| 逆再生・一時停止・進行度の取得が要る | WAAPI（`el.animate()`、`getAnimations()`） |
| 目標が頻繁に変わる／ジェスチャ／数値追随 | JS のバネ（`assets/spring.mjs`） |
| バネの質感を CSS だけで再現したい | `linear()` イージング（下記） |

## `linear()` でバネを CSS に落とす
```bash
node scripts/spring-metrics.mjs 22 0.8 --css-linear
# duration: 385ms
# easing: linear(0, 0.021, 0.0747, …, 1)
```
```css
.pill { transition: transform 385ms linear(0, 0.021, /* … 出力をそのまま貼る … */ 1); }
```
- 制約：CSS は**速度を引き継げない**。途中で目標が変わるとその時点の位置から新しい曲線を最初から再生する。割り込みが頻繁／ドラッグ併用なら JS のバネにする。
- duration は 0.1% 整定（`settle01Ms`）。見た目が止まるのは 2% 整定（`settle2Ms`）の頃なので、予算判定は 2% で行う。

## View Transitions（空間の連続）
```js
const run = () => { /* DOM を更新する */ };
if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) run();
else document.startViewTransition(run);
```
```css
.card { view-transition-name: card-1; }                       /* 一意な名前 */
::view-transition-group(card-1) { animation-duration: 250ms; animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1); }
```
- 同時に生きる遷移は1つ。新しく開始すると前のものはスキップされ、中断可能性の原則は満たしにくい（連打される操作には向かない）。
- `view-transition-name` は同時に重複させない。多数の要素に付けると重い。

## 合成だけで動かす
- 動かすのは `transform` と `opacity`。`width`／`height`／`top`／`left`／`margin` を毎フレーム変えない。
- 幅が変わるピルは「固定幅の箱を `scaleX` する」か、`translateX` ＋ 幅をバネで別管理（`demo.html` は前者）。**文字を含む要素を scale すると文字が歪む**ので、背景だけを scale し、文字は別要素にする。
- `will-change` は動かす直前〜直後だけ。常時付けない。
- 並び替えは FLIP：①最初の位置を測る ②DOM を更新して最後の位置を測る ③差分を `transform` で打ち消す ④`transform` を 0 へアニメーション。

## reduced-motion は「消す」のでなく「縮める」
- 移動・拡縮・視差・回転・ループ・バウンスは**無効化**し、最終形へ即着地。
- 状態を伝える短いフェード（〜150ms）や色の変化は**残してよい**（フィードバックまで消さない）。
```css
:root { --dur-move: 250ms; --dur-fade: 150ms; }
@media (prefers-reduced-motion: reduce) { :root { --dur-move: 0.01ms; } }   /* 移動系だけ即着地。フェードは残す */
.sheet { transition: transform var(--dur-move) cubic-bezier(0.22, 1, 0.36, 1), opacity var(--dur-fade) linear; }
```
- JS 駆動は `matchMedia('(prefers-reduced-motion: reduce)')` を監視する（`createMotionLoop` は実装済み）。

## 止める（ループ・常時アニメーション）
- 画面外：`IntersectionObserver` で `animation-play-state: paused`／ループ停止。
- タブ非表示：`visibilitychange`（`createMotionLoop` は対応済み。CSS アニメーションはブラウザが間引く）。
- 検証：`node scripts/probe-motion.mjs <page> --idle` が「何もしていない1秒間の rAF 呼び出し数と実行中アニメーション数」を出す。
