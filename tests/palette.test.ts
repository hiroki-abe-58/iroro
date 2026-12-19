import { describe, expect, it } from 'vitest';

import { contrastRatio, hexToOklch, oklchToHex } from '../src/engine/color';
import { PAIRINGS, checkScheme, requirement } from '../src/engine/evidence';
import {
  FAMILIES,
  HARMONIES,
  LEVELS,
  ROLES,
  SCHEMES,
  TINTS,
  derivePalette,
  familyRoles,
  type Settings,
} from '../src/engine/palette';
import { allChecks, buildResult } from '../src/engine/result';

const HEX = /^#[0-9a-f]{6}$/;

/** 色相環を 15° 刻みで一周し、明るさと鮮やかさを変えた種。黒・白・灰色も入れる。 */
const SEEDS: readonly string[] = [
  ...Array.from({ length: 24 }, (_, i) => i * 15).flatMap((h) => [
    oklchToHex({ l: 0.3, c: 0.12, h }),
    oklchToHex({ l: 0.55, c: 0.2, h }),
    oklchToHex({ l: 0.75, c: 0.15, h }),
    oklchToHex({ l: 0.92, c: 0.06, h }),
  ]),
  '#000000',
  '#ffffff',
  '#808080',
  '#3346d3',
  '#f0d100',
];

const base: Settings = { seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' };

describe('derivePalette', () => {
  it('すべての役割に #rrggbb を返す', () => {
    const palette = derivePalette(base);
    for (const scheme of SCHEMES) {
      expect(Object.keys(palette[scheme]).sort()).toEqual([...ROLES].sort());
      for (const role of ROLES) expect(palette[scheme][role]).toMatch(HEX);
    }
  });

  it('どの色・どのレベル・どの色づけ・どのアクセントでも、すべての組が基準を満たす', () => {
    const failures: string[] = [];
    let count = 0;
    for (const seed of SEEDS) {
      for (const level of LEVELS) {
        for (const tint of TINTS) {
          for (const { shift } of HARMONIES) {
            const result = buildResult({ seed, accentShift: shift, level, tint });
            for (const scheme of SCHEMES) {
              for (const check of result.checks[scheme]) {
                count += 1;
                if (!check.pass) {
                  failures.push(`${seed} ${level} ${tint} ${String(shift)} ${scheme}: ${check.fg} / ${check.bg} = ${check.ratio.toFixed(3)} < ${String(check.min)}`);
                }
              }
            }
          }
        }
      }
    }
    expect(failures).toEqual([]);
    // 組の数が減っていたら、検査が抜けている
    expect(count).toBe(SEEDS.length * LEVELS.length * TINTS.length * HARMONIES.length * SCHEMES.length * PAIRINGS.length);
    // 4242 通りの配色を導く総当たり。手元で約 3 秒、CI では既定の 5 秒を超えるので、この 1 本だけ余裕を持たせる
  }, 60_000);

  it('好きな色が基準を満たしていれば、ライトのメインは好きな色そのもの', () => {
    expect(derivePalette(base).light.main).toBe('#3346d3');
  });

  it('明るい色は、色相を保ったまま、ライトでは暗く導く（ダークでは明るいまま）', () => {
    const seed = '#f0d100';
    const palette = derivePalette({ ...base, seed });
    expect(palette.light.main).not.toBe(seed);
    expect(hexToOklch(palette.light.main).l).toBeLessThan(hexToOklch(seed).l);
    expect(Math.abs(hexToOklch(palette.light.main).h - hexToOklch(seed).h)).toBeLessThan(5);
    expect(palette.dark.main).toBe(seed);
  });

  it('アクセントは、種から指定の角度だけ色相が離れる', () => {
    const palette = derivePalette({ ...base, seed: '#3346d3', accentShift: 120 });
    const expected = (hexToOklch('#3346d3').h + 120) % 360;
    expect(Math.abs(hexToOklch(palette.dark.accent).h - expected)).toBeLessThan(6);
  });

  it('AAA は AA より厳しい色になる', () => {
    const aa = derivePalette({ ...base, seed: '#e03131', level: 'AA' });
    const aaa = derivePalette({ ...base, seed: '#e03131', level: 'AAA' });
    expect(contrastRatio(aaa.light.main, aaa.light.surface)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(aaa.light.main, aaa.light.surface)).toBeGreaterThan(contrastRatio(aa.light.main, aa.light.surface));
  });

  it('無彩色の色づけでは、面に色が乗らない', () => {
    const palette = derivePalette({ ...base, tint: 'neutral' });
    for (const scheme of SCHEMES) {
      for (const role of ['background', 'surface', 'surface-variant', 'border', 'text'] as const) {
        expect(hexToOklch(palette[scheme][role]).c).toBeLessThan(0.001);
      }
    }
  });

  it('灰色を選べば、灰色のまま（色づけても色が乗らない）', () => {
    const palette = derivePalette({ ...base, seed: '#808080', tint: 'strong' });
    expect(hexToOklch(palette.light.background).c).toBeLessThan(0.001);
    expect(hexToOklch(palette.light.main).c).toBeLessThan(0.001);
  });

  it('意味の色は、好きな色によらず同じ色相を保つ', () => {
    const a = derivePalette({ ...base, seed: '#3346d3', tint: 'neutral' });
    const b = derivePalette({ ...base, seed: '#f0d100', tint: 'neutral' });
    for (const family of ['success', 'warning', 'danger', 'info'] as const) {
      expect(a.light[family]).toBe(b.light[family]);
      expect(a.dark[family]).toBe(b.dark[family]);
    }
  });
});

describe('checkScheme', () => {
  it('前景ごとに 1 行。面が複数あれば、比がいちばん小さい面で測る', () => {
    const { palette } = buildResult(base);
    const checks = checkScheme(palette.light, 'AA');
    expect(checks).toHaveLength(PAIRINGS.length);
    const text = checks.find((check) => check.fg === 'text');
    expect(text).toBeDefined();
    const ratios = (['background', 'surface', 'surface-variant'] as const).map((bg) =>
      contrastRatio(palette.light.text, palette.light[bg]),
    );
    expect(text?.ratio).toBe(Math.min(...ratios));
  });

  it('どの系統も、色・色の上の文字・淡い面の上の文字を検査する', () => {
    const fgs = new Set(PAIRINGS.map((pairing) => pairing.fg));
    for (const family of FAMILIES) {
      const [color, on, , onSoft] = familyRoles(family);
      expect(fgs.has(color) && fgs.has(on) && fgs.has(onSoft)).toBe(true);
    }
  });

  it('基準は、文字が 1.4.3（AA）か 1.4.6（AAA）、非テキストが 1.4.11', () => {
    expect(requirement('text', 'AA')).toEqual({ criterion: '1.4.3', min: 4.5 });
    expect(requirement('text', 'AAA')).toEqual({ criterion: '1.4.6', min: 7 });
    expect(requirement('non-text', 'AA')).toEqual({ criterion: '1.4.11', min: 3 });
    expect(requirement('non-text', 'AAA')).toEqual({ criterion: '1.4.11', min: 3 });
  });

  it('基準に届かない色は、不適合として報告する（検査が素通しになっていない）', () => {
    const { palette } = buildResult(base);
    const broken = { ...palette.light, text: '#cccccc' };
    const text = checkScheme(broken, 'AA').find((check) => check.fg === 'text');
    expect(text?.pass).toBe(false);
  });

  it('allChecks は、ライトとダークの両方を返す', () => {
    expect(allChecks(buildResult(base))).toHaveLength(PAIRINGS.length * 2);
  });
});
