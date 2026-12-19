/**
 * 色の計算。純粋関数だけで、DOM に触らない。
 *
 * - 色の値は '#rrggbb'（小文字）で持つ
 * - 明度を動かすのは OKLCH（知覚的に均一な色空間）。色相が転ばず「黄色は黄色の系統のまま暗くなる」
 * - コントラスト比は WCAG 2.2 の定義（相対輝度から (L1 + 0.05) / (L2 + 0.05)）
 *
 * OKLCH の変換と明度の探索は、gassan のドキュメントサイトのテーマ（site/theme/engine.ts）と同じ考え方。
 */

export interface Oklch {
  /** 明度 0〜1 */
  l: number;
  /** 彩度 0〜約 0.37 */
  c: number;
  /** 色相 0〜360（度） */
  h: number;
}

/* -------------------------------------------------------------------------- */
/* 16 進数                                                                    */
/* -------------------------------------------------------------------------- */

/** normalizeHex が読める形の説明（読めなかったときに、人と AI に伝える）。 */
export const HEX_FORM = "'#rrggbb' か '#rgb' の形の色（'#' は無くてもよい）";

/** '#abc' / 'abc' / '#AABBCC' を '#aabbcc' にする。読めなければ null。 */
export function normalizeHex(value: string): string | null {
  const digits = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim())?.[1];
  if (!digits) return null;
  const full = digits.length === 3 ? [...digits].map((char) => char + char).join('') : digits;
  return `#${full.toLowerCase()}`;
}

/** '#rrggbb' → 0〜1 の sRGB（ガンマ補正あり）。 */
function hexToRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/* -------------------------------------------------------------------------- */
/* WCAG 2.2 のコントラスト比                                                  */
/* -------------------------------------------------------------------------- */

/** sRGB のガンマを外す。しきい値 0.04045 は WCAG 2.2 の相対輝度の定義のとおり。 */
const toLinear = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number): number => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

/** 相対輝度（WCAG 2.2 "relative luminance"）。 */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** コントラスト比（WCAG 2.2 "contrast ratio"）。1〜21。順序は問わない。 */
export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/* -------------------------------------------------------------------------- */
/* OKLCH                                                                      */
/* -------------------------------------------------------------------------- */

/** 0〜1 の sRGB（ガンマ補正あり）→ OKLCH。 */
export function rgbToOklch(red: number, green: number, blue: number): Oklch {
  const r = toLinear(red);
  const g = toLinear(green);
  const b = toLinear(blue);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return { l: L, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h };
}

export const hexToOklch = (hex: string): Oklch => rgbToOklch(...hexToRgb(hex));

/** OKLCH → 線形 sRGB。色域の外もそのまま返す。 */
function oklchToLinear({ l, c, h }: Oklch): [number, number, number] {
  const rad = (h * Math.PI) / 180;
  const A = c * Math.cos(rad);
  const B = c * Math.sin(rad);
  const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

const inGamut = (rgb: readonly number[]): boolean => rgb.every((v) => v >= -1e-6 && v <= 1 + 1e-6);
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** OKLCH → '#rrggbb'。sRGB の色域に入らなければ、明度と色相を保ったまま彩度だけを落とす。 */
export function oklchToHex(color: Oklch): string {
  const l = clamp01(color.l);
  let c = Math.max(0, color.c);
  if (!inGamut(oklchToLinear({ l, c, h: color.h }))) {
    let lo = 0;
    let hi = c;
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) / 2;
      if (inGamut(oklchToLinear({ l, c: mid, h: color.h }))) lo = mid;
      else hi = mid;
    }
    c = lo;
  }
  const rgb = oklchToLinear({ l, c, h: color.h }).map((v) => Math.round(toGamma(clamp01(v)) * 255));
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** 色相を度で回す（0〜360 に収める）。 */
export const rotateHue = (h: number, degrees: number): number => (((h + degrees) % 360) + 360) % 360;

/* -------------------------------------------------------------------------- */
/* 明度の調整                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * 色相と彩度を保ったまま、条件を満たす明度のうち、種に最も近いものを返す。
 *
 * toward は明度を動かす先（0 = 黒へ、1 = 白へ）。その端では条件が必ず通ること
 * （白い面の上の文字なら黒、暗い面の上の文字なら白）を前提に、端から種の側へ二分探索する。
 * 種がはじめから条件を満たしていれば、種のまま返す。
 */
export function fitLightness(seed: Oklch, toward: 0 | 1, passes: (hex: string) => boolean): string {
  const at = (l: number): string => oklchToHex({ l, c: seed.c, h: seed.h });
  if (passes(at(seed.l))) return at(seed.l);
  let pass: number = toward;
  let fail = seed.l;
  for (let i = 0; i < 30; i += 1) {
    const mid = (pass + fail) / 2;
    if (passes(at(mid))) pass = mid;
    else fail = mid;
  }
  // 彩度を色域に合わせて落とした影響で、境目がわずかに揺れることがある。通るまで一歩ずつ進める。
  let l = pass;
  const step = toward === 0 ? -0.002 : 0.002;
  while (!passes(at(l)) && l > 0 && l < 1) l += step;
  return at(clamp01(l));
}
