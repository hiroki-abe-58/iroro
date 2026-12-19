# iroro

好きな色を 1 つ選ぶと、読める配色を導く配色ツール。

**<https://hiroki-abe-58.github.io/iroro/>**

色を選ぶと、ライトとダークの両方について、面・文字・メイン・アクセント・意味の色（成功・注意・危険・情報）を役割ごとに導く。
どの組も WCAG 2.2 のコントラスト比を満たし、その根拠と設定を YAML で書き出せる。
画面は [gassan](https://github.com/hiroki-abe-58/gassan) で組んでいて、ページそのものが、いま導いた配色で描かれる。

## 使い方

1. 色を選ぶ（並んだ色から選ぶ・自分で選ぶ・おまかせ）
2. アクセントの色（類似色・トライアド・分裂補色・補色）、適合レベル（AA / AAA）、背景の色づけを決める
3. 配色・見本・エビデンスを確かめて、YAML を写す

「見え方」を切り替えると、配色と見本を P型・D型・T型の色覚の模擬で確かめられる。

## 根拠にしている基準

[WCAG 2.2](https://www.w3.org/TR/WCAG22/)（W3C 勧告。ISO/IEC 40500:2025 としても承認されている）の 3 つの達成基準。

| 達成基準 | レベル | 内容 |
|---|---|---|
| 1.4.3 コントラスト（最低限） | AA | 文字と背景のコントラスト比は 4.5:1 以上 |
| 1.4.6 コントラスト（高度） | AAA | 文字と背景のコントラスト比は 7:1 以上 |
| 1.4.11 非テキストのコントラスト | AA | 部品を見分けるのに要る線は、隣り合う色に対して 3:1 以上 |

- コントラスト比は WCAG 2.2 の定義のとおり、相対輝度から `(L1 + 0.05) / (L2 + 0.05)` で求める
- 大きな文字に認められる緩和（3:1 / 4.5:1）は使わない。どの大きさの文字にも使える色だけを適合とする
- 日本の JIS X 8341-3:2016 は WCAG 2.0（ISO/IEC 40500:2012）の一致規格で、1.4.3 と 1.4.6 の値は同じ
- APCA の Lc も添えるが、規格ではないので合否には使わない（参考値）

## 色の導き方

好きな色を種として、OKLCH（知覚的に均一な色空間）で色相と彩度を保ったまま明度だけを動かす。
ライトは暗い方へ、ダークは明るい方へ動かし、基準を満たす明度のうち種に最も近いものを取る（種が満たしていれば、種のまま使う）。
黄色のように明るい色は、白い面の上で 4.5:1 を取るために、からし色まで暗くなる。読めることを優先した結果である。

意味の色（成功・注意・危険・情報）は、色相が意味そのものなので、好きな色には寄せない。
導いた色が基準を満たすかは、出来上がった色から測り直している（`src/engine/evidence.ts`）。

## YAML

```yaml
iroro: 1                 # 書き出しの形の版
seed: "#3346d3"          # 好きな色
settings:
  harmony: complementary # analogous / triadic / split-complementary / complementary
  accent-hue-shift: 180  # アクセントの色相を、種から何度ずらしたか（OKLCH の色相）
  level: AA              # AA / AAA
  tint: soft             # neutral / soft / strong（背景の色づけ）
standard:
  name: "WCAG 2.2"
  level: AA
  text: { criterion: "1.4.3", min-ratio: 4.5 }
  non-text: { criterion: "1.4.11", min-ratio: 3 }
colors:
  light: { background: "#f8faff", text: "#151822", main: "#3346d3", on-main: "#ffffff" } # ほか 27 役割
  dark: {}               # light と同じ役割
evidence:
  light:                 # 前景の色ごとに 1 行。bg は、載る面のうち比がいちばん小さい面
    - { fg: main, bg: surface-variant, kind: text, ratio: 6.23, min: 4.5, criterion: "1.4.3", apca-lc: 74.9, pass: true }
  dark: []
```

（上は形を示すための抜粋。実際の出力は入れ子を省略せずに書く。）

役割は 31 個。

| 系統 | 役割 |
|---|---|
| ベース | `background` `surface` `surface-variant` `border` `outline` `text` `text-muted` |
| メイン・アクセント・意味の色 | 系統ごとに `<名前>`（塗り・リンク） `on-<名前>`（塗りの上の文字） `<名前>-soft`（淡い面） `on-<名前>-soft`（淡い面の上の文字）。名前は `main` `accent` `success` `warning` `danger` `info` |

`text` `text-muted` と各系統の色は、`background` `surface` `surface-variant` のどれに載せても基準を満たす。
`border` は飾りの線で、コントラストの基準を課していない。部品の境目には `outline` を使う。

## 開発

```bash
npm install
npm run dev        # 開発サーバー
npm run typecheck  # 型チェック
npm test           # 単体テスト（色の計算・配色の総当たり・YAML の往復）
npm run build      # dist/ に出力
```

- `src/engine/` … 色の計算（純粋関数だけ。DOM に触らない）
- `src/ui/` … 画面。配色を CSS のカスタムプロパティにして、gassan の部品と見本に渡す
- gassan は npm の公開版より新しい部品を使うので、GitHub のコミットを固定して入れている

`main` に入ると、GitHub Actions が検査とビルドを行い、GitHub Pages に公開する（`.github/workflows/pages.yml`）。
