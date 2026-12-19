import { describe, expect, it } from 'vitest';

import { hexToOklch, oklchToHex } from '../src/engine/color';
import { prominentColors } from '../src/engine/image';

/** [色, 画素の数, 不透明度] の並びから、画素（RGBA）を作る。 */
function pixels(...blocks: (readonly [hex: string, count: number, alpha?: number])[]): number[] {
  return blocks.flatMap(([hex, count, alpha = 255]) => {
    const n = Number.parseInt(hex.slice(1), 16);
    return Array.from({ length: count }, () => [(n >> 16) & 255, (n >> 8) & 255, n & 255, alpha]).flat();
  });
}

describe('prominentColors（画像の画素から、目立つ色を取り出す）', () => {
  it('広い白地の中の、小さくても鮮やかな色を、多い順に拾う', () => {
    expect(prominentColors(pixels(['#ffffff', 900], ['#f2a900', 20], ['#1a8f5a', 80], ['#222222', 100]))).toEqual(['#1a8f5a', '#f2a900']);
  });

  it('近い色相の画素は、ならして 1 色にする', () => {
    const colors = prominentColors(pixels(['#e03131', 50], ['#e8443a', 50], ['#d92b2b', 50]));
    expect(colors).toHaveLength(1);
    expect(hexToOklch(colors[0] ?? '').h).toBeCloseTo(hexToOklch('#e03131').h, -1);
  });

  it('わずかしか無い色は拾わない（にじみや写り込み）', () => {
    expect(prominentColors(pixels(['#3346d3', 1000], ['#ff4f9a', 2]))).toEqual(['#3346d3']);
  });

  it('透けた画素は数えない', () => {
    expect(prominentColors(pixels(['#e03131', 500, 0], ['#3346d3', 10]))).toEqual(['#3346d3']);
  });

  it('拾う数は limit まで', () => {
    // 色相を 60 度ずつ離した 6 色。前のものほど多い
    const rainbow = pixels(...[0, 60, 120, 180, 240, 300].map((h, index) => [oklchToHex({ l: 0.6, c: 0.12, h }), 60 - index * 10] as const));
    expect(prominentColors(rainbow)).toHaveLength(6);
    expect(prominentColors(rainbow, 3)).toEqual(prominentColors(rainbow).slice(0, 3));
  });

  it('色のついた画素が無ければ、全体をならした灰色を 1 つ返す', () => {
    const colors = prominentColors(pixels(['#000000', 50], ['#ffffff', 50]));
    expect(colors).toHaveLength(1);
    expect(hexToOklch(colors[0] ?? '').c).toBeLessThan(0.005);
  });

  it('数えられる画素が無ければ、空', () => {
    expect(prominentColors([])).toEqual([]);
    expect(prominentColors(pixels(['#e03131', 10, 0]))).toEqual([]);
  });
});
