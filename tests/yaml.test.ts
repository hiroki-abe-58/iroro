import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

import { toDocument, toYamlDocument } from '../src/engine/document';
import { HARMONIES, LEVELS, TINTS } from '../src/engine/palette';
import { buildResult } from '../src/engine/result';
import { toYaml } from '../src/engine/yaml';

describe('toYaml', () => {
  it('色の値（# で始まる）を引用符で包む（コメントとして読まれない）', () => {
    expect(toYaml({ main: '#3346d3' })).toBe('main: "#3346d3"\n');
  });

  it('真偽値や数として読まれる文字列は、引用符で包んで文字列のまま保つ', () => {
    const value = { a: 'on', b: 'yes', c: 'true', d: 'null', e: '1.4.3', f: '42', g: 'WCAG 2.2', h: 'on-main' };
    expect(parse(toYaml(value))).toEqual(value);
  });

  it('数と真偽値は、そのままの型で読める', () => {
    const value = { ratio: 4.61, min: 7, pass: true, off: false };
    expect(parse(toYaml(value))).toEqual(value);
  });

  it('入れ子のマップと、マップの並びを読める形で出す', () => {
    const value = { colors: { light: { main: '#3346d3' } }, evidence: [{ fg: 'text', ratio: 14.2, pass: true }], tags: ['a', 'b'] };
    expect(parse(toYaml(value))).toEqual(value);
  });

  it('コメントは先頭に置く', () => {
    expect(toYaml({ a: 1 }, ['一行目', '二行目'])).toBe('# 一行目\n# 二行目\na: 1\n');
  });

  it('入れ子のマップを並びの要素にはできない（黙って壊れた YAML を出さない）', () => {
    expect(() => toYaml([{ a: { b: 1 } }])).toThrow(TypeError);
  });
});

describe('toYamlDocument', () => {
  it('どの設定でも、本物の YAML パーサで読むと、出したデータに一致する', () => {
    for (const level of LEVELS) {
      for (const tint of TINTS) {
        for (const { shift } of HARMONIES) {
          const result = buildResult({ seed: '#f0d100', accentShift: shift, level, tint });
          expect(parse(toYamlDocument(result))).toEqual(toDocument(result));
        }
      }
    }
  });

  it('設定・基準・両方の配色・根拠を持つ', () => {
    const result = buildResult({ seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' });
    const doc = parse(toYamlDocument(result)) as Record<string, unknown>;
    expect(doc).toMatchObject({
      iroro: 1,
      url: 'https://hiroki-abe-58.github.io/iroro/?seed=3346d3&accent=180&level=AA&tint=soft',
      seed: '#3346d3',
      settings: { harmony: 'complementary', 'accent-hue-shift': 180, level: 'AA', tint: 'soft' },
      standard: {
        name: 'WCAG 2.2',
        level: 'AA',
        text: { criterion: '1.4.3', 'min-ratio': 4.5 },
        'non-text': { criterion: '1.4.11', 'min-ratio': 3 },
      },
      colors: { light: { main: '#3346d3', 'on-main': '#ffffff' } },
    });
    expect(Object.keys(doc)).toEqual(['iroro', 'url', 'seed', 'settings', 'standard', 'colors', 'evidence']);
  });

  it('比は切り捨てて出す（基準に届いていない値を、届いたように見せない）', () => {
    const result = buildResult({ seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' });
    const doc = parse(toYamlDocument(result)) as { evidence: { light: { ratio: number; min: number; pass: boolean }[] } };
    result.checks.light.forEach((check, i) => {
      const row = doc.evidence.light[i];
      expect(row?.ratio).toBeLessThanOrEqual(check.ratio);
      expect(row?.pass).toBe((row?.ratio ?? 0) >= (row?.min ?? Infinity));
    });
  });

  it('先頭のコメントに、根拠の件数と適合レベルを書く', () => {
    const result = buildResult({ seed: '#3346d3', accentShift: 180, level: 'AAA', tint: 'soft' });
    expect(toYamlDocument(result)).toContain('evidence の 42 組すべてが WCAG 2.2 レベル AAA の基準を満たす。');
  });
});
