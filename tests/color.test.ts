import { describe, expect, it } from 'vitest';

import { contrastRatio, fitLightness, hexToOklch, normalizeHex, oklchToHex, relativeLuminance, rotateHue } from '../src/engine/color';

describe('normalizeHex', () => {
  it('3 桁・大文字・# なしを #rrggbb にそろえる', () => {
    expect(normalizeHex('#ABC')).toBe('#aabbcc');
    expect(normalizeHex('3346D3')).toBe('#3346d3');
    expect(normalizeHex('  #3346d3 ')).toBe('#3346d3');
  });
  it('読めない値は null', () => {
    expect(normalizeHex('#12')).toBeNull();
    expect(normalizeHex('blue')).toBeNull();
  });
});

describe('WCAG 2.2 のコントラスト比', () => {
  it('白と黒は 21:1、同じ色は 1:1', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 10);
    expect(contrastRatio('#3346d3', '#3346d3')).toBe(1);
  });
  it('順序によらない', () => {
    expect(contrastRatio('#3346d3', '#ffffff')).toBe(contrastRatio('#ffffff', '#3346d3'));
  });
  it('白の上の灰色は、#767676 で 4.5:1 を超え、#777777 では届かない', () => {
    // WCAG の解説でよく引かれる境目。#767676 は 4.54:1、#777777 は 4.48:1
    expect(contrastRatio('#767676', '#ffffff')).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio('#777777', '#ffffff')).toBeLessThan(4.5);
  });
  it('相対輝度は、白が 1、黒が 0', () => {
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 10);
    expect(relativeLuminance('#000000')).toBe(0);
  });
});

describe('OKLCH', () => {
  it('sRGB の原色を、公開されている OKLCH の値に変換する', () => {
    // Björn Ottosson の OKLab の定義から求めた値（CSS Color 4 の oklch() と同じ）
    const red = hexToOklch('#ff0000');
    expect(red.l).toBeCloseTo(0.628, 3);
    expect(red.c).toBeCloseTo(0.2577, 3);
    expect(red.h).toBeCloseTo(29.23, 1);
    const blue = hexToOklch('#0000ff');
    expect(blue.l).toBeCloseTo(0.452, 3);
    expect(blue.c).toBeCloseTo(0.3132, 3);
    expect(blue.h).toBeCloseTo(264.05, 1);
  });
  it('#rrggbb → OKLCH → #rrggbb で元に戻る', () => {
    for (const hex of ['#3346d3', '#f0d100', '#00a05b', '#d6336c', '#808080', '#000000', '#ffffff']) {
      expect(oklchToHex(hexToOklch(hex))).toBe(hex);
    }
  });
  it('色域の外は、明度と色相を保って彩度を落とす', () => {
    const hex = oklchToHex({ l: 0.9, c: 0.3, h: 264 });
    const back = hexToOklch(hex);
    expect(back.l).toBeCloseTo(0.9, 2);
    expect(back.c).toBeLessThan(0.3);
    expect(Math.abs(back.h - 264)).toBeLessThan(3);
  });
  it('色相は 0〜360 に収まる', () => {
    expect(rotateHue(350, 30)).toBe(20);
    expect(rotateHue(10, -30)).toBe(340);
  });
});

describe('fitLightness', () => {
  const onWhite = (hex: string): boolean => contrastRatio(hex, '#ffffff') >= 4.5;

  it('種が条件を満たしていれば、種のまま返す', () => {
    expect(fitLightness(hexToOklch('#3346d3'), 0, onWhite)).toBe('#3346d3');
  });
  it('満たしていなければ、色相を保ったまま、条件をちょうど満たすところまで暗くする', () => {
    const seed = hexToOklch('#f0d100');
    const fitted = fitLightness(seed, 0, onWhite);
    expect(onWhite(fitted)).toBe(true);
    // 暗くしすぎていない（基準のすぐ上で止まる）
    expect(contrastRatio(fitted, '#ffffff')).toBeLessThan(4.7);
    expect(Math.abs(hexToOklch(fitted).h - seed.h)).toBeLessThan(4);
  });
  it('白へ向けても同じ', () => {
    const onDark = (hex: string): boolean => contrastRatio(hex, '#16181d') >= 4.5;
    const fitted = fitLightness(hexToOklch('#1a237e'), 1, onDark);
    expect(onDark(fitted)).toBe(true);
    expect(contrastRatio(fitted, '#16181d')).toBeLessThan(4.7);
  });
});
