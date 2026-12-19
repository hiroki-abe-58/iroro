import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, parseSettings } from '../src/state/settings';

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
});
