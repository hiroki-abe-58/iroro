/**
 * APCA（Accessible Perceptual Contrast Algorithm）の Lc 値。
 *
 * WCAG 3 に向けて検討されてきた知覚コントラストの手法で、規格ではない。iroro では合否の判定には使わず、
 * WCAG 2.2 の比に添える参考値として出す（暗い面の上の文字で、2.x の比と見え方がずれるのを補うため）。
 *
 * 定数と手順は APCA-W3 0.0.98G-4g（Myndex/apca-w3 の APCAcontrast と sRGBtoY）のとおり。
 * tests/apca.test.ts が、同じ実装の公開されている検査値と突き合わせる。
 */

const MAIN_TRC = 2.4;
const COEFFICIENTS = [0.2126729, 0.7151522, 0.072175] as const;

const NORM_BG = 0.56;
const NORM_TXT = 0.57;
const REV_TXT = 0.62;
const REV_BG = 0.65;

const BLACK_THRESHOLD = 0.022;
const BLACK_CLAMP = 1.414;
const SCALE = 1.14;
const OFFSET = 0.027;
const DELTA_Y_MIN = 0.0005;
const LOW_CLIP = 0.1;

/** '#rrggbb' → 画面の輝度 Y（APCA の sRGBtoY）。黒に近い側は持ち上げる（soft clamp）。 */
function screenLuminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1, 7), 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const y = channels.reduce((sum, value, i) => sum + (COEFFICIENTS[i] ?? 0) * (value / 255) ** MAIN_TRC, 0);
  return y > BLACK_THRESHOLD ? y : y + (BLACK_THRESHOLD - y) ** BLACK_CLAMP;
}

/**
 * 文字の色と背景の色から Lc を返す。明るい面に暗い文字なら正、暗い面に明るい文字なら負。
 * 差が小さすぎる組は 0。
 */
export function apcaContrast(text: string, background: string): number {
  const yText = screenLuminance(text);
  const yBg = screenLuminance(background);
  if (Math.abs(yBg - yText) < DELTA_Y_MIN) return 0;
  if (yBg > yText) {
    const sapc = (yBg ** NORM_BG - yText ** NORM_TXT) * SCALE;
    return sapc < LOW_CLIP ? 0 : (sapc - OFFSET) * 100;
  }
  const sapc = (yBg ** REV_BG - yText ** REV_TXT) * SCALE;
  return sapc > -LOW_CLIP ? 0 : (sapc + OFFSET) * 100;
}
