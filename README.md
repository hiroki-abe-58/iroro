# iroro

好きな色を 1 つ選ぶと、読める配色を導く配色ツール。

**<https://hiroki-abe-58.github.io/iroro/>**

色を選ぶと、ライトとダークの両方について、面・文字・メイン・アクセント・意味の色（成功・注意・危険・情報）を役割ごとに導く。
どの組も WCAG 2.2 のコントラスト比を満たし、その根拠と設定を YAML で書き出せる。
画面は [gassan](https://github.com/hiroki-abe-58/gassan) で組んでいて、ページそのものが、いま導いた配色で描かれる。

同じ計算を、コマンド（`iroro`）と MCP サーバーからも使える。AI のエージェントが配色を導き、人はその結果を画面で確かめられる。

## 画面で使う

1. 色を選ぶ（並んだ色から選ぶ・自分で選ぶ・おまかせ）
2. アクセントの色（類似色・トライアド・分裂補色・補色）、適合レベル（AA / AAA）、背景の色づけを決める
3. 配色・見本・エビデンスを確かめて、YAML を写す

「見え方」を切り替えると、配色と見本を P型・D型・T型の色覚の模擬で確かめられる。

## コマンドで使う

Node.js 20 以上で動く。入れずに使うなら `npx` で呼ぶ。

```bash
npx -y @genelab/iroro generate --seed 3346d3
```

```bash
iroro generate --seed <色> [オプション]   # 配色を導いて書き出す
iroro check <前景> <背景> [オプション]    # 2 色のコントラスト比を、WCAG 2.2 の達成基準に照らす
iroro mcp                                 # MCP サーバーとして起動する（stdio）
```

| オプション | 値 | 既定 |
|---|---|---|
| `--seed` | 好きな色。`#rrggbb` か `#rgb`（`#` は無くてもよい） | なし（必須） |
| `--accent-shift` | アクセントの色相を、好きな色から何度ずらすか。`30` `-30`（類似色） `120` `-120`（トライアド） `150` `-150`（分裂補色） `180`（補色） | `180` |
| `--level` | 適合レベル。`AA` `AAA` | `AA` |
| `--tint` | 背景の色づけ。`neutral` `soft` `strong` | `soft` |
| `-f`, `--format` | 書き出す形。`yaml` `json` `css`（`check` は `yaml` `json`） | `yaml` |

```bash
iroro generate --seed f0d100 --accent-shift -120 --level AAA --tint strong
iroro generate --seed 3346d3 --format css > palette.css
iroro check ffffff 3346d3 --format json
```

- 書き出しは標準出力に、誤りの説明は標準エラー出力に出す
- 読めない値を渡すと、既定に置き換えず、何が違うかを知らせて終了コード 2 で終わる
- シェルでは `#` がコメントの始まりになるので、色に `#` を付けるなら引用符で包む（`--seed "#3346d3"`）

## AI から使う

### MCP サーバー

`iroro mcp` は、stdio でつなぐ MCP サーバーになる。

```bash
claude mcp add iroro -- npx -y @genelab/iroro mcp
```

設定ファイルに書くなら、次のとおり。

```json
{
  "mcpServers": {
    "iroro": { "command": "npx", "args": ["-y", "@genelab/iroro", "mcp"] }
  }
}
```

| 道具 | 引数 | 返すもの |
|---|---|---|
| `generate_palette` | `seed`（必須）、`accent_shift`、`level`、`tint`、`format` | 配色（`yaml` / `json` / `css`） |
| `check_contrast` | `foreground`（必須）、`background`（必須）、`format` | 2 色のコントラスト比と、達成基準ごとの合否 |

引数の値と既定は、コマンドのオプションと同じ。

### 共有リンク

設定をクエリに載せた URL を開くと、その配色が画面に出る。色は `#` を外して書く。

```
https://hiroki-abe-58.github.io/iroro/?seed=3346d3&accent=180&level=AA&tint=soft
```

コマンドと MCP サーバーの書き出しには、この URL（`url`）が入る。AI が導いた配色を、人がそのまま目で確かめられる。

### llms.txt

AI 向けの説明（入口、設定、役割と載せてよい組、書き出しの形）を <https://hiroki-abe-58.github.io/iroro/llms.txt> に置いている。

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

## 書き出しの形

### YAML と JSON

どちらも同じデータ。画面の YAML も、コマンドと MCP サーバーの書き出しも、この形で出す。

```yaml
iroro: 1                 # 書き出しの形の版
url: "https://hiroki-abe-58.github.io/iroro/?seed=3346d3&accent=180&level=AA&tint=soft" # この配色を画面で開く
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
基準を満たすことを確かめてあるのは、evidence に並ぶ組だけ。ほかの組で使うときは、`iroro check` で確かめる。

### CSS

`--format css` は、役割ごとのカスタムプロパティを出す。ライトを `:root` に、ダークを `prefers-color-scheme` の中に書く。

```css
:root {
  color-scheme: light dark;
  --color-background: #f8faff;
  --color-main: #3346d3;
  --color-on-main: #ffffff;
  /* ほか 28 役割 */
}

@media (prefers-color-scheme: dark) {
  :root {
    --color-background: #0d0f15;
    /* … */
  }
}
```

## 開発

```bash
npm install
npm run dev        # 画面の開発サーバー
npm run typecheck  # 型チェック
npm test           # 単体テスト（色の計算・配色の総当たり・書き出しの往復・コマンド・MCP サーバー）
npm run build      # 画面を dist/ に出力
npm run build:cli  # コマンドを dist-cli/iroro.js に出力（依存を 1 ファイルにまとめる）
npm run smoke      # ビルドしたコマンドと MCP サーバーを、実際に起動して確かめる
```

- `src/engine/` … 色の計算と、設定の読み取り、書き出し（純粋関数だけ。DOM に触らない）
- `src/ui/` … 画面。配色を CSS のカスタムプロパティにして、gassan の部品と見本に渡す
- `src/cli/` … コマンド。引数を読んで、エンジンの結果を書き出す
- `src/mcp/` … MCP サーバー。エンジンを 2 つの道具として渡す
- gassan は npm の公開版より新しい部品を使うので、GitHub のコミットを固定して入れている。SSH の鍵が無い環境では、
  `git config --global url."https://github.com/".insteadOf "ssh://git@github.com/"` を先に実行する
- npm で配るのは `dist-cli/` だけ。MCP の SDK と zod はビルドでまとめるので、利用する側に依存は入らない

`main` に入ると、GitHub Actions が検査とビルドを行い、画面を GitHub Pages に公開する（`.github/workflows/pages.yml`）。
