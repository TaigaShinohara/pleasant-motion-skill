# バネのレシピ（実装・換算・ジェスチャ）

数式と実装の正本は `../assets/spring.mjs`、指標と換算の計算は `../scripts/spring-metrics.mjs`、検証は `../scripts/test-spring.mjs`。この文書は「どう使うか」だけを書く。

## 1. なぜ解析解のバネか（正確に）
- フレームごとの数値積分（Euler 法など）は、結果がフレームレートに依存し、低 fps で暴れることがある。
- 閉形式（解析解）は時刻 `dt` の位置と速度を式で直接出すので、**同じ総時間なら 30fps でも 240fps でも同じ軌道**になる（`test-spring.mjs` で 1e-9 まで一致を確認済み）。
- 注意：**「震えない」のは解析解のおかげではなく減衰 `z` のおかげ。** 解析解でも `z<1` なら行き過ぎて戻る。着地の質は `z` で決まる。

## 2. パラメータと指標
- `w`（rad/s）：大きいほど速い。実用域 12〜32。
- `z`：1 未満＝行き過ぎる、1＝行き過ぎなしで最速、1 超＝遅い。日常 UI は 0.7〜1.0。0.6 未満の揺れは不具合に読まれやすい（上流 Fluid の知見）。
- **行き過ぎ量**（`z<1`）：`exp(-πz/√(1-z²))`。z=0.8 → 1.5%、z=0.58 → 10.7%。
- **整定時間**：指標は「最後に 2% の帯の外にいた時刻」（`settle2Ms`）。SKILL.md の 400ms 予算はこれで測る。目で止まって見えるまで（0.1%）は `settle01Ms`。
- 数値は `node scripts/spring-metrics.mjs --presets` で出す。任意の値は `node scripts/spring-metrics.mjs <w> <z>`。

| トークン | w | z | 2%整定 | 0.1%整定 | 行き過ぎ |
|---|---|---|---|---|---|
| snappy | 22 | 0.80 | 170ms | 385ms | 1.5% |
| soft | 13 | 0.86 | 329ms | 674ms | 0.5% |
| firm | 32 | 1.00 | 182ms | 288ms | 0% |
| bouncy | 17 | 0.58 | 347ms | 721ms | 10.7%（ご褒美・キャラ専用） |

## 3. 使い方（Web / `assets/spring.mjs`）
```js
import { createSpring, createMotionLoop, SPRING } from './spring.mjs';

const x = createSpring(0, { ...SPRING.snappy, precision: 0.1 }); // precision は値の単位（px なら 0.1、不透明度なら 0.001）
const loop = createMotionLoop(() => { el.style.transform = `translateX(${x.value}px)`; });
loop.add(x);

x.target = 240; loop.wake();   // 目標を変えたら wake() 。割り込みで再度 target を変えても位置と速度は引き継がれる
```
- ループは rAF 1本。全部静止すると rAF を止め、タブが隠れると止まり、戻ると再開する。`prefers-reduced-motion: reduce` の間は毎フレーム `snap()`（即着地）。
- `dt` は 1/20 秒で頭打ち（タブ復帰・長いフレーム対策）。
- 不正な `w`/`z`（`w<=0`、`z<0`、非有限）は `RangeError`。
- 動かすのは `transform`／`opacity`。`width`／`height`／`top`／`left` を毎フレーム変えない（`probe-motion.mjs` が検出する）。
- 実演：`../examples/demo.html`（ピル／数字＋棒／カードから育つダイアログ）。

## 4. プラットフォーム換算（質量1）
標準のバネを使い、自前実装はしない。換算は `scripts/spring-metrics.mjs` が出す。内部実装の差で数％ずれうるので、実機で整定時間とオーバーシュートを測って確認すること。

| 環境 | 使うもの | 換算 |
|---|---|---|
| Android Compose | `spring(dampingRatio, stiffness)` | dampingRatio = z、stiffness = w² |
| Android View | `SpringAnimation` / `SpringForce` | 同上（`setDampingRatio`, `setStiffness`） |
| Flutter | `SpringDescription.withDampingRatio(mass: 1, stiffness: w², ratio: z)` | **`SpringDescription(damping: …)` は比ではなく絶対値**（= 2·z·w）。比で渡すなら `withDampingRatio` |
| SwiftUI | `.spring(response:dampingFraction:)` | response = 2π/w、dampingFraction = z |
| Web CSS | `linear()` イージング or JS 駆動 | `web-platform.md` |

| トークン | stiffness (w²) | Flutter damping (2zw) | SwiftUI response |
|---|---|---|---|
| snappy | 484 | 35.2 | 0.286 |
| soft | 169 | 22.36 | 0.483 |
| firm | 1024 | 64 | 0.196 |
| bouncy | 289 | 19.72 | 0.370 |

## 5. ドラッグ・ジェスチャ
- **離した瞬間の速度を引き継ぐ**：直近 約80ms のポインタ位置から速度（px/s）を求め、`spring.velocity = v` を入れてから `target` を決める。位置も速度も連続するので「投げた感じ」になる。
- **着地先の決め方（フリング）**：`target = 現在位置 + v · τ` を吸着候補（スナップ点）へ丸める。τ は **初期値 0.15〜0.25 秒、実機で調整**（本リポジトリでは検証していない）。
- **範囲外の抵抗（ラバーバンド）**：限界を超えた移動量 `x` に対し `offset = (x · d · c) / (d + c · x)`（d＝ビューの寸法、c＝約0.55）が一般的な式。離したら範囲内の `target` へバネで戻す。c は調整値。
- ドラッグ中は追随に `spring.firm`（行き過ぎなし）か、指に直結（バネを介さない）にする。指より遅れる追随は「重い」と感じやすい。

## 6. 数値・グラフの追随
- 数字・棒・順位は**値ごとに独立したバネ**で追随させる（`demo.html` の `numV` と `barV`）。全体を1つのイージングで動かすより、着地がずれて自然に見える。
- 桁が変わる数字は `font-variant-numeric: tabular-nums` で幅のガタつきを消す。
- 並び替え（ランキング）は、値のバネと位置のバネを分ける。位置は FLIP（First-Last-Invert-Play）で測って `transform` だけ動かす。
- 多数の値が同時に動くのは「1つの意味（更新された）」の中なので原則6に反しない。ただし値ごとの時間差（stagger）は付けない。
