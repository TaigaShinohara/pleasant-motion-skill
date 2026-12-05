---
name: pleasant-motion-skill
description: Design, implement and audit UI animation so it feels good — judge each motion by "does it mean something", then apply the principles (continuity, instant response, soft landing, interruptibility, restraint, calm) with measurable gates. Springs are one tool, not the goal. Use for "add animation", "make it feel smooth/natural", "review the motion", page/screen transitions, state changes, number/chart updates, drag, reward effects. アニメーションを入れて／動きを気持ちよくして／モーションを見直して／ヌルヌルさせて、と言われたときに使う。
license: MIT
metadata:
  version: "1.1.0"
---

# pleasant-motion-skill — 気持ちのいいアニメーションにする

## 芯

**気持ちよさは目的、バネは手段。動かす前に「この動きは何を伝えるか」を決め、伝え終わったら静かに止まる。**

装飾だけの動きは付けない。物差しは「意味のある動きか」と「追いやすく自然に着地するか」。派手さではない。

## 使う場面 / 使わない場面

- 使う：新規実装・改修・審査のどれでも。画面遷移、部品の状態変化（開閉・選択・展開）、数値・グラフ・並び順の更新、ドラッグ、ご褒美演出（達成など）。「なんか気持ち悪い・安っぽい・うるさい」という違和感の調査。
- 使わない：色・質感・レイアウト・情報設計の審査（動きだけを見る）。形が化ける専用の演出はこのスキルの `references/morph.md`。
- 対象：Web（HTML/CSS/JS）が主。Android（Compose/View）・Flutter・SwiftUI は、同じ原則と数値をその環境の標準バネで実装する（換算は `references/spring-recipes.md`）。**自動測定スクリプトは Web のみ**。ネイティブは同じ閾値を各環境のツールで測る。

## 原則（7か条）

1. **意味が先、動きは後。** 動きは次のどれかを伝えるためにだけ付ける。どれにも当たらなければ付けない。
   状態変化（選択された／開いた） / 因果（押したからこれが出た） / 空間の連続（このカードがこの画面になった） / フィードバック（受け付けた・失敗した） / 喜び（成果に連動したときだけ。毎回やらない）
2. **連続性。** 要素はテレポートさせない。出どころから育ち、戻るときは出どころへ帰る。
3. **即応。** 入力への反応は次のフレームで始める。前置き・溜めは日常操作に入れない。体感は終わりの長さより始まりの速さで決まる。
4. **自然な着地。** 速く出て、柔らかく止まる。行き過ぎは小さく短く（日常は 2% 以内）。大きな震えは「バグ・酔い」に読まれる。
5. **中断できる。** 動作中に次の入力が来たら、現在位置（と勢い）から次の目標へ向かう。完了まで入力を塞がない。逆再生は「巻き戻し」ではなく現在地からの帰路にする。
6. **節度。** 同時に動かすのは**1つの意味**。時間は短く（日常は 2% 整定で 400ms 以内）。ループは生きている情報（読み込み中など）だけ、画面を離れたら止める。
   - 「1つの意味」＝同じ意味を担う動きの集まり。例：ダイアログの背景（スクリム）と本体は「開いた」の1つで、同じ進捗値に連動させる。別の意味（開いた＋通知バッジの点滅）を同時に鳴らさない。
7. **静けさの尊重。** `prefers-reduced-motion` では**縮める**：移動・拡縮・視差・回転・ループ・バウンスを消して最終形へ即着地し、状態を伝える短いフェード（〜150ms）や色変化は残す。電池・発熱に効く常時アニメーションは止める設定を用意する。

一貫性は原則ではなくトークン（後述）で担保する。

## 手段の選び方

| 状況 | 手段 |
|---|---|
| 入力で目標が**頻繁・連続的に変わる**（ドラッグ、タブ連打、数値ストリーム、ポインタ追随）／ジェスチャの**勢いを渡したい** | **バネ** |
| 開始と終了が決まった**一発**（出現・退場・画面遷移・ご褒美） | **イージング**（CSS transition / WAAPI / View Transitions）。ブラウザ標準の再生・逆再生で足りるならそれを使う |
| 進捗そのものを見せる（読み込みバー）／時刻連動の粒子 | 線形・ステップ |
| 意味の表（原則1）のどれにも当たらない／頻繁で小さい変化（入力中の文字など） | **動かさない** |

迷ったら：連続的に追随＝バネ、再生し切る一発＝イージング、迷う小さな変化＝動かさない。CSS だけでバネの質感が欲しい一発は `linear()`（`references/web-platform.md`）。

## 手順

1. **棚卸し**：画面の「変わるもの」を全部挙げる（選択・開閉・数値・並び順・表示/非表示・ドラッグ・達成）。
2. **意味付け**：各変化に原則1の意味を1つ割り当て、下の表で作業メモに残す。割り当てられない変化は「動かさない」。これが設計の正本。

   | 変わるもの | 意味 | 手段 | トークン | reduced-motion 時 |
   |---|---|---|---|---|
   | タブの選択ピル | 状態変化 | バネ | spring.snappy | 即着地 |

3. **手段と数値**：手段の表で選び、数値は下のトークンから取る。新しい数値を発明しない。
4. **実装**：`transform`／`opacity` だけを動かす。時間でなく経過時間・解析解で計算する（フレームレート非依存）。実装は `assets/spring.mjs`、Web の手段は `references/web-platform.md`、ドラッグは `references/spring-recipes.md` の「ドラッグ・ジェスチャ」。
5. **検証**：下の「納品前ゲート」を、可能なものは測定スクリプトで数値で通す。体感でしか分からない項目は実機で確認し、催促しない。

## トークン（既定値。プロジェクトの方針ファイルへ転記して使う）

**時間とイージング（一発の動き）**

| トークン | 用途 | 既定 |
|---|---|---|
| `motion.fast` | フィードバック（押下・小物の切替） | 150ms |
| `motion.base` | 状態変化（開閉・選択・展開） | 250ms |
| `motion.slow` | 画面遷移・大きな要素 | 350ms |
| `motion.exit` | 退場（入場の 0.7 倍、最短 100ms） | 入場 × 0.7 |
| `ease.out` | 既定の曲線（速く出て柔らかく止まる） | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `ease.linear` | 進捗表示・時刻連動のみ | `linear` |

`ease.in`（ゆっくり出る）は日常操作に使わない（即応に反する）。

**バネ（連続追随・割り込み）** — `w` は rad/s、`z` は減衰比。整定は「最後に 2% の帯の外にいた時刻」。

| トークン | 用途 | w | z | 2%整定 | 行き過ぎ |
|---|---|---|---|---|---|
| `spring.snappy` | 既定（ピル・ダイアログ・選択） | 22 | 0.80 | 170ms | 1.5% |
| `spring.soft` | 大きい面・数値/グラフの追随 | 13 | 0.86 | 329ms | 0.5% |
| `spring.firm` | 行き過ぎゼロでキビキビ | 32 | 1.00 | 182ms | 0% |
| `spring.bouncy` | ご褒美・キャラ専用（日常部品に使わない） | 17 | 0.58 | 347ms | 10.7% |

- 上の値は本スキル独自の出発点（上流ライブラリのプリセットと同一とは主張しない）。表の数値は `node scripts/spring-metrics.mjs --presets` で再現できる。
- 日常 UI の `z` は 0.6 未満にしない（揺れがバグに読まれる）。`bouncy` だけが例外で、用途を限定する。
- 時間系とバネ系の目安対応：`fast`≈`firm`、`base`≈`snappy`、`slow`≈`soft`。
- 他環境への換算（Compose の stiffness、Flutter の damping、SwiftUI の response）は `references/spring-recipes.md`。

## アンチパターン（見つけたら直す）

- **全部入り**：全要素が別々に飛んでくる（主役が消える）。入場は1つの意味に揃えるか、無しにする。
- **震える着地**：`z` が低すぎてブルブルする。
- **待たせる開始**：タップ後に溜め・前置きがある。
- **ブロックする動き**：動作中にタップが効かない、連打で詰まる・二重に開く。
- **レイアウトのガタつき**：`width`/`height`/`margin` を毎フレーム変えて周りが揺れる。
- **意味のないループ**：飾りの脈動・回転が止まらない。
- **画面外でも回り続ける**：電池と発熱の無駄。
- **画面ごとにバラバラ**：同じ「開く」で速さや曲線が違う。トークンで揃える。
- **reduced-motion で全部消す**：状態を伝えるフィードバックまで失う。「縮める」。

## 納品前ゲート（10項目）と検証方法

「測定」は `scripts/probe-motion.mjs`（Playwright）で数値化できる。使い方は下の「検証コマンド」。

| # | 合格条件 | 方法 |
|---|---|---|
| 1 | 動くもの全てに、原則1の意味が言える（意味の表が埋まっている） | 目視（表） |
| 2 | 要素がテレポートしていない（出どころと帰り先が追える） | 目視＋測定（フレーム間の位置ジャンプ ≦ 移動量の 35%） |
| 3 | 入力の次のフレームで動き始める（開始 ≦ 50ms） | 測定 |
| 4 | 日常の動きの行き過ぎ ≦ 2%、2回目の跳ね返りが見えない（bouncy 指定箇所を除く）。`transform`/`opacity` 以外を動かしていない | 測定 |
| 5 | 動作中の次の入力が受理され、位置が飛ばない・詰まらない | 測定（`--interrupt`） |
| 6 | 同時に動くのは1つの意味（明示した演出を除く） | 目視＋測定（同時に動く要素数・アニメ数は参考値） |
| 7 | 日常の動きの 2% 整定 ≦ 400ms、1秒超は演出として明示したものだけ | 測定 |
| 8 | reduced-motion で移動系が即着地し、フィードバック（フェード・色）は残る | 測定（`--reduced`）＋目視 |
| 9 | 何もしていない画面でループ・常時アニメーションが動いていない（rAF ≦ 2回/秒、実行中アニメ 0） | 測定（`--idle`） |
| 10 | 測定結果（JSON か出力）を成果物に添え、体感でしか分からない点を「実機待ち」と明記した | 手順 |

静止画では動きは伝わらない。**目視だけで合格にしない**（気持ちよさの判断はフレーム画像からは信頼できない）。

## 検証コマンド（Web）

スキルのディレクトリ（このファイルがある場所）で実行する。

```bash
# バネの指標・換算（依存なし）
node scripts/spring-metrics.mjs --presets
# 実装のセルフチェック（フレームレート非依存・割り込み・境界値など）
node scripts/test-spring.mjs
# ページの動きを測る（Playwright が必要）。ローカルHTMLはそのまま渡せる
node scripts/probe-motion.mjs examples/demo.html --trigger "[data-tab='2']" --watch "#pill"
node scripts/probe-motion.mjs examples/demo.html --trigger "[data-tab='2']" --watch "#pill" --interrupt "[data-tab='0']" --interrupt-after 80
node scripts/probe-motion.mjs examples/demo.html --trigger "[data-tab='2']" --watch "#pill" --reduced
node scripts/probe-motion.mjs examples/demo.html --idle
```
失敗したゲートがあれば終了コード 1。`--allow-bounce` はご褒美・キャラの演出にだけ使う。`--json` で機械可読。

## ファイル案内

- `assets/spring.mjs` — 解析解バネ＋rAF ループ（依存ゼロ、reduced-motion・可視性対応）。
- `references/spring-recipes.md` — 指標、使い方、プラットフォーム換算、ドラッグ・数値追随。
- `references/web-platform.md` — CSS / `linear()` / View Transitions / reduced-motion / 合成だけで動かす。
- `references/morph.md` — 形が化けるモーフ専用（必要なときだけ）。
- `scripts/` — `spring-metrics.mjs`（指標・換算・`linear()` 生成）、`test-spring.mjs`、`probe-motion.mjs`。
- `examples/demo.html` — ピル／数字＋棒／カードから育つダイアログ。ゲートの実測の対象。

## 出典

- バネの定式化・`w`/`z` の呼び方・モーフの指針：Fluid（useFluid/fluidui、MIT）。許諾全文は `THIRD_PARTY_NOTICES.md`。
- 「手触り」の先行知見：Make Interfaces Feel Better（Jakub Krehel）。
