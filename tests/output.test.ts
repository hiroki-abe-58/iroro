import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

import { checkPair, readPair, toPairDocument } from '../src/engine/contrast';
import { toDocument, toYamlDocument } from '../src/engine/document';
import { renderPairCheck, renderPalette } from '../src/engine/output';
import { ROLES, SCHEMES, type Scheme } from '../src/engine/palette';
import { buildResult } from '../src/engine/result';

const result = buildResult({ seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' });

describe('renderPalette', () => {
  it('yaml は、画面が出す YAML と同じ文字列', () => {
    expect(renderPalette(result, 'yaml')).toBe(toYamlDocument(result));
  });

  it('json は、YAML と同じデータ', () => {
    expect(JSON.parse(renderPalette(result, 'json'))).toEqual(toDocument(result));
  });

  it('css は、ライトとダークのすべての役割をカスタムプロパティにする', () => {
    const css = renderPalette(result, 'css');
    const [light = '', dark = ''] = css.split('@media (prefers-color-scheme: dark)');
    const declared = (block: string): Record<string, string> =>
      Object.fromEntries([...block.matchAll(/--color-([a-z-]+): (#[0-9a-f]{6});/g)].map(([, role = '', hex = '']) => [role, hex]));
    const blocks: Record<Scheme, string> = { light, dark };
    for (const scheme of SCHEMES) {
      expect(declared(blocks[scheme])).toEqual(Object.fromEntries(ROLES.map((role) => [role, result.palette[scheme][role]])));
    }
  });

  it('css の先頭に、画面で確かめる URL と、基準を満たすことを書く', () => {
    const css = renderPalette(result, 'css');
    expect(css).toContain('https://hiroki-abe-58.github.io/iroro/?seed=3346d3&accent=180&level=AA&tint=soft');
    expect(css).toContain('検査した 42 組すべてが WCAG 2.2 レベル AA の基準を満たす。');
  });
});

describe('checkPair', () => {
  it('白と黒は 21:1 で、どの達成基準も満たす', () => {
    const check = checkPair('#000000', '#ffffff');
    expect(check.ratio).toBeCloseTo(21, 10);
    expect(check.criteria.map(({ criterion, pass }) => [criterion, pass])).toEqual([
      ['1.4.3', true],
      ['1.4.6', true],
      ['1.4.11', true],
    ]);
  });

  it('#777 と白は 4.47:1。文字の基準には届かないが、非テキストの基準は満たす', () => {
    const check = checkPair('#777777', '#ffffff');
    expect(toPairDocument(check)).toMatchObject({ fg: '#777777', bg: '#ffffff', ratio: 4.47 });
    expect(check.criteria.map(({ criterion, min, pass }) => [criterion, min, pass])).toEqual([
      ['1.4.3', 4.5, false],
      ['1.4.6', 7, false],
      ['1.4.11', 3, true],
    ]);
  });

  it('比は、前景と背景を入れ替えても同じ', () => {
    expect(checkPair('#3346d3', '#ffffff').ratio).toBe(checkPair('#ffffff', '#3346d3').ratio);
  });
});

describe('readPair', () => {
  it("'#' の無い色や 3 桁の色も読む", () => {
    expect(readPair({ fg: 'FFF', bg: '3346d3' })).toMatchObject({ ok: true, check: { fg: '#ffffff', bg: '#3346d3' } });
  });

  it('色として読めなければ、どちらが読めなかったかを返す', () => {
    expect(readPair({ fg: 'white', bg: '#000' })).toMatchObject({ ok: false, problems: [{ key: 'fg', received: 'white' }] });
    expect(readPair({ fg: 'white', bg: 12 })).toMatchObject({ ok: false, problems: [{ key: 'fg' }, { key: 'bg', received: 12 }] });
  });
});

describe('renderPairCheck', () => {
  const check = checkPair('#777777', '#ffffff');

  it('yaml は、本物の YAML パーサで読むと、出したデータに一致する', () => {
    expect(parse(renderPairCheck(check, 'yaml'))).toEqual(toPairDocument(check));
  });

  it('json は、YAML と同じデータ', () => {
    expect(JSON.parse(renderPairCheck(check, 'json'))).toEqual(toPairDocument(check));
  });
});
