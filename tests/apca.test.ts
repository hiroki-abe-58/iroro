import { describe, expect, it } from 'vitest';

import { apcaContrast } from '../src/engine/apca';

describe('APCA の Lc', () => {
  // APCA-W3 0.0.98G-4g が返す値。実装（定数と手順）を写し間違えていないことを確かめる
  const cases: readonly (readonly [text: string, background: string, lc: number])[] = [
    ['#888888', '#ffffff', 63.056469930209424],
    ['#ffffff', '#888888', -68.54146436644962],
    ['#000000', '#aaaaaa', 58.146262578561334],
    ['#aaaaaa', '#000000', -56.24113336839742],
    ['#112233', '#ddeeff', 91.66830811481631],
    ['#ddeeff', '#112233', -93.06770049484275],
    ['#112233', '#444444', 8.32326136957393],
    ['#444444', '#112233', -7.526878460278154],
  ];

  it.each(cases)('文字 %s / 背景 %s → Lc %f', (text, background, lc) => {
    expect(apcaContrast(text, background)).toBeCloseTo(lc, 9);
  });

  it('同じ色は 0', () => {
    expect(apcaContrast('#3346d3', '#3346d3')).toBe(0);
  });
});
