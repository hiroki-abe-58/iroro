import { describe, expect, it } from 'vitest';

import { fromQuery, toShareUrl } from '../src/engine/link';
import { HARMONIES, LEVELS, TINTS, type Settings } from '../src/engine/palette';
import { DEFAULT_SETTINGS, parseSettings, readSettings } from '../src/engine/settings';

describe('parseSettings', () => {
  it('正しい値は、そのまま読む（色は #rrggbb にそろえる）', () => {
    expect(parseSettings({ seed: '#F0D100', accentShift: -120, level: 'AAA', tint: 'strong' })).toEqual({
      seed: '#f0d100',
      accentShift: -120,
      level: 'AAA',
      tint: 'strong',
    });
  });

  it('欠けた項目と読めない値は、既定で埋める', () => {
    expect(parseSettings({ seed: 'blue', accentShift: 45, level: 'A', tint: 1 })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ seed: '#00a05b' })).toEqual({ ...DEFAULT_SETTINGS, seed: '#00a05b' });
  });

  it('オブジェクトでなければ、既定の設定', () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('#3346d3')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  });

  it('文字列で来た値（CLI の引数・URL のクエリ）も読む', () => {
    expect(parseSettings({ seed: 'f0d100', accentShift: '-30', level: 'aaa', tint: 'Neutral' })).toEqual({
      seed: '#f0d100',
      accentShift: -30,
      level: 'AAA',
      tint: 'neutral',
    });
  });
});

describe('readSettings', () => {
  it('欠けた項目は、既定で埋める', () => {
    expect(readSettings({ seed: '#00a05b' })).toEqual({ ok: true, settings: { ...DEFAULT_SETTINGS, seed: '#00a05b' } });
  });

  it('読めない項目があれば設定にせず、どの項目が、何であるべきかを返す', () => {
    expect(readSettings({ seed: 'blue', accentShift: '45', level: 'AA' })).toEqual({
      ok: false,
      problems: [
        { key: 'seed', expected: "'#rrggbb' か '#rgb' の形の色（'#' は無くてもよい）", received: 'blue' },
        { key: 'accentShift', expected: '30, -30, 120, -120, 150, -150, 180 のどれか', received: '45' },
      ],
    });
  });

  it('空の文字列を 0 として読まない', () => {
    expect(readSettings({ seed: '#00a05b', accentShift: '' })).toMatchObject({ ok: false, problems: [{ key: 'accentShift' }] });
  });
});

describe('共有リンク', () => {
  it('設定を、色の # を外してクエリに載せる', () => {
    expect(toShareUrl({ seed: '#3346d3', accentShift: -120, level: 'AAA', tint: 'strong' })).toBe(
      'https://hiroki-abe-58.github.io/iroro/?seed=3346d3&accent=-120&level=AAA&tint=strong',
    );
  });

  it('どの設定も、リンクにして読み戻すと元に戻る', () => {
    for (const { shift } of HARMONIES) {
      for (const level of LEVELS) {
        for (const tint of TINTS) {
          const settings: Settings = { seed: '#f0d100', accentShift: shift, level, tint };
          expect(parseSettings(fromQuery(new URL(toShareUrl(settings)).search))).toEqual(settings);
        }
      }
    }
  });

  it('載っている項目だけを取り出す', () => {
    expect(fromQuery('?seed=00a05b&utm_source=x')).toEqual({ seed: '00a05b' });
  });

  it('設定が 1 つも載っていなければ、共有リンクではない', () => {
    expect(fromQuery('')).toBeNull();
    expect(fromQuery('?utm_source=x')).toBeNull();
  });
});
