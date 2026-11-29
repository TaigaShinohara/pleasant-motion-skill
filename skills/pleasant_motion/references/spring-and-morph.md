# バネと形モーフのレシピ（pleasant_motion の実装正本）

> 出典：Fluid（useFluid/fluidui、MIT License）のエンジン `@usefluid/motion`（spring.ts / morph.ts）と同梱スキル fluid-metamorph。数式とプリセットは MIT の範囲で転記し、考え方は pleasant_motion の原則に合わせて再構成した。Fluid 本体（React部品・CLI）は前提にしない。

## 1. なぜ「解析解」のバネか

バネをフレームごとの数値積分（Euler法など）で解くと、結果がフレームレートに依存し、低fpsで震えたり暴れたりする。Fluid の方式は **閉形式（解析解）**：時刻 dt に対する位置と速度を式で直接出すので、**30fps でも 240fps でも同じ軌道**になり、着地で震えない。これが「ヌルヌル」の正体の一つ。

パラメータは2つだけ：

- `w`（frequency）：大きいほど速い。実用域 12〜32
- `z`（damping ratio）：1未満＝行き過ぎて戻る、1＝行き過ぎなしで最速着地、1超＝ねっとり遅い。日常UIは 0.7〜1.0

プリセット（SKILL.md のトークンと同一）：

| 名前 | w | z | 用途 |
|---|---|---|---|
| snappy | 22 | 0.80 | 既定。ピル・ダイアログ・選択 |
| soft | 13 | 0.86 | 大きな面・グラフの追随 |
| firm | 32 | 1.00 | 行き過ぎゼロ。業務系・素早い切替 |
| bouncy | 17 | 0.58 | ご褒美・キャラ専用（日常部品禁止） |

## 2. 素のJS実装（Space／Web用・依存ゼロ）

Fluid の `stepSpring` / `createSpring` の書き写し（MIT表記をファイル冒頭に残すこと）：

```js
// Spring math adapted from Fluid (@usefluid/motion, MIT License)
// https://github.com/useFluid/fluidui
function stepSpring(x, v, target, w, z, dt) {
  const d = x - target;
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    const e = Math.exp(-z * w * dt);
    const c = Math.cos(wd * dt), s = Math.sin(wd * dt);
    const b = (v + z * w * d) / wd;
    return { x: target + e * (d * c + b * s),
             v: e * (v * c - ((z * w * v + w * w * d) / wd) * s) };
  } else if (z === 1) {
    const e = Math.exp(-w * dt);
    const b = v + w * d;
    return { x: target + e * (d + b * dt), v: e * (v - w * b * dt) };
  }
  const k = w * Math.sqrt(z * z - 1);
  const r1 = -z * w + k, r2 = -z * w - k;
  const a = (v - r2 * d) / (r1 - r2), b = d - a;
  return { x: target + a * Math.exp(r1 * dt) + b * Math.exp(r2 * dt),
           v: a * r1 * Math.exp(r1 * dt) + b * r2 * Math.exp(r2 * dt) };
}

function createSpring(initial, { w = 22, z = 0.8 } = {}) {
  const s = { value: initial, velocity: 0, target: initial };
  s.step = (dt) => {
    if (!(dt > 0 && dt < Infinity)) return s.value !== s.target;
    const r = stepSpring(s.value, s.velocity, s.target, w, z, dt);
    s.value = r.x; s.velocity = r.v;
    if (Math.abs(r.x - s.target) < 0.001 && Math.abs(r.v) < 0.01) {
      s.value = s.target; s.velocity = 0; return false; // 静止
    }
    return true; // まだ動く
  };
  return s;
}
```

使い方の型：

- 値ごとに spring を1つ作り、`target` を差し替えるだけ。割り込み時は現在値と速度がそのまま引き継がれる（原則5「中断できる」の実装がこれ）。
- 駆動は `requestAnimationFrame` のループ1本に集約し、全部の spring が静止したらループを止める（電池・CPUの節度）。
- `prefers-reduced-motion` が有効なら step を回さず `value = target` で即着地。
- 実証：試作Space「Fluid試作」（slug: fluidshi-zuo）— ピル／数字＋棒／ダイアログの3デモがこの型で動いている。

## 3. 他プラットフォームでの対応物

わざわざ自前実装せず、標準のバネを使うのが原則（数値の意味だけ合わせる）。

| 環境 | 使うもの | 備考 |
|---|---|---|
| Android Compose | `spring(dampingRatio, stiffness)` / `animate*AsState` | dampingRatio が z、stiffness は w² 相当。既定トークンはプロジェクト側で定数化 |
| Android View | `SpringAnimation`（DynamicAnimation） | 同上。天気のこたえ等の素のViewアプリはこちら |
| Flutter | `SpringSimulation` / `AnimationController` + 物理 | SpringDescription の damping／stiffness が対応 |
| iOS SwiftUI | `.spring(response:dampingFraction:)` | response は周期系の指定。dampingFraction が z 相当 |
| Web（CSS） | バネは CSS に無いので JS 駆動か、割り切って cubic-bezier のイージング | 再生し切る一発なら CSS transition で十分（手段の表どおり） |

## 4. 形モーフ（Metamorph）のルール — 形が化ける動きをするときだけ

ロゴや図形同士を溶かして変形させる場合の、Fluid 由来の実証ルール：

1. **輪郭に点を撒く**：中心から放射状ではなく、輪郭（border）に沿って等間隔に点を置き、各点を少しずつ違う速さのバネで動かすと「液体のように流れる」着地になる。静止時は元の図形が正確に戻る。
2. **部品は大きさ順にペアにする**：状態間で部品の数と「大きい順」の並びを揃える。崩すと部品同士がすれ違い・交差する。
3. **小さい中身は本体パスに入れない**：目・文字・ドットなどの細部を本体の輪郭に含めると裂ける。細部は別要素としてバネで追随させる。
4. **余分な部品は点から生やす**：3本線→×印のような変化は、余る部品を点に縮めて消すと自然。
5. **spread（点ごとの速さのばらつき、既定0.22）は短距離専用**：長距離の変形では 0.05 近くまで下げるか、中間形を経由する。窓全体をモーフさせず、縁だけを動かす（MorphDialog の方式）。
6. **塗りでモーフ、線は先に輪郭化**：ストロークのアイコンはデザインツール側でアウトライン化してから使う。全状態で同じ viewBox（例：120×120）に収める。

症状→対処：部品が入れ替わる＝大きさ順の不一致／形が裂ける＝細部が本体パス内／トゲが出る＝spread過大／ねじれる＝始点の位置が両状態で違う（同じ側から始めるか単純形を経由）。

## 5. 数値・グラフの追随

- 数字・棒・順位は「値ごとに独立したバネ」で追随させる（Fluid のダッシュボード部品の方式）。全体を1つのイージングで動かすより、各値の着地がずれて「水のよう」に見える。
- 桁が変わる数字は等幅フォント（tabular-nums）で表示し、幅のガタつきを消す。
- 並び替え（ランキング）は、値のバネと位置のバネを分ける。位置は FLIP（First-Last-Invert-Play）で測って transform だけ動かす。
