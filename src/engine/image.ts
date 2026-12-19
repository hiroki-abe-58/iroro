/**
 * 画像の画素から、目立つ色を取り出す。
 * 受け取るのは画素の並びだけで、画像の読み込みはしない（画面の側が行う。src/ui/pixels.ts）。
 *
 * 色相を区切って画素を数え、多い順に拾う。数えるときは彩度で重みを付けるので、白や灰色の広い背景の中の、
 * 小さくても鮮やかな色（ロゴの色など）が先に来る。
 */
import { oklchToHex, rgbToOklch } from './color';

/** 色相の区切りの数（1 つ 15 度）。 */
const BINS = 24;
/** これより灰色に近い画素は、色として数えない。 */
const MIN_CHROMA = 0.04;
/** 重みが全体のこの割合に届かない色相は拾わない（圧縮のにじみや、わずかな写り込み）。 */
const MIN_SHARE = 0.03;
/** 拾った色どうしの、色相の差の下限（度）。隣の区切りにまたがった同じ色を、2 度拾わない。 */
const MIN_GAP = 30;
/** 半分より透けた画素は数えない。 */
const MIN_ALPHA = 128;

interface Bin {
  weight: number;
  l: number;
  c: number;
  x: number;
  y: number;
}

const hueGap = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

/**
 * rgba は、1 画素を赤・緑・青・不透明度（どれも 0〜255）の 4 つで並べたもの（canvas の ImageData.data の形）。
 * 目立つ順に、最大 limit 色を '#rrggbb' で返す。色のついた画素が無ければ、全体をならした灰色を 1 つ返す。
 * 数えられる画素が無ければ（すべて透明など）、空。
 */
export function prominentColors(rgba: ArrayLike<number>, limit = 6): string[] {
  const bins: Bin[] = Array.from({ length: BINS }, () => ({ weight: 0, l: 0, c: 0, x: 0, y: 0 }));
  let grayCount = 0;
  let grayLightness = 0;

  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if ((rgba[i + 3] ?? 0) < MIN_ALPHA) continue;
    const { l, c, h } = rgbToOklch((rgba[i] ?? 0) / 255, (rgba[i + 1] ?? 0) / 255, (rgba[i + 2] ?? 0) / 255);
    if (c < MIN_CHROMA) {
      grayCount += 1;
      grayLightness += l;
      continue;
    }
    const bin = bins[Math.floor((h / 360) * BINS) % BINS];
    if (!bin) continue;
    const rad = (h * Math.PI) / 180;
    bin.weight += c;
    bin.l += l * c;
    bin.c += c * c;
    bin.x += Math.cos(rad) * c;
    bin.y += Math.sin(rad) * c;
  }

  const total = bins.reduce((sum, bin) => sum + bin.weight, 0);
  const picked: { l: number; c: number; h: number }[] = [];
  for (const bin of bins.filter((item) => item.weight > 0 && item.weight >= total * MIN_SHARE).sort((a, b) => b.weight - a.weight)) {
    if (picked.length >= limit) break;
    // その区切りに入った画素の、重みつきの平均。色相は角度なので、向き（cos と sin）でならす
    const h = ((Math.atan2(bin.y, bin.x) * 180) / Math.PI + 360) % 360;
    if (picked.every((color) => hueGap(color.h, h) >= MIN_GAP)) picked.push({ l: bin.l / bin.weight, c: bin.c / bin.weight, h });
  }

  if (picked.length > 0) return picked.map(oklchToHex);
  return grayCount > 0 ? [oklchToHex({ l: grayLightness / grayCount, c: 0, h: 0 })] : [];
}
