import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { toShareUrl } from '../src/engine/link';
import { MOODS, MOOD_IDS } from '../src/engine/mood';
import { PALETTE_FORMATS } from '../src/engine/output';
import { BASE_ROLES, FAMILIES, LEVELS, TINTS } from '../src/engine/palette';
import { ACCENT_SHIFTS, DEFAULT_SETTINGS } from '../src/engine/settings';

/** AI 向けの説明。AI はここに書いてあることを信じて使うので、コードとずれていないことを確かめる。 */
const llms = readFileSync(new URL('../public/llms.txt', import.meta.url), 'utf8');

describe('llms.txt', () => {
  it('コードが受け付ける値と、役割の名前を、すべて挙げている', () => {
    const words = [
      ...ACCENT_SHIFTS.map(String),
      ...LEVELS,
      ...TINTS,
      ...PALETTE_FORMATS,
      ...BASE_ROLES,
      ...FAMILIES,
      ...MOOD_IDS,
      'generate_palette',
      'list_moods',
      'check_contrast',
    ];
    for (const word of words) expect(llms).toContain(`\`${word}\``);
  });

  it('雰囲気は、名前と一言の説明を、定義のとおりに挙げている', () => {
    for (const mood of MOODS) expect(llms).toContain(`| \`${mood.id}\` | ${mood.name} | ${mood.note} |`);
  });
});

describe('README', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');

  it('雰囲気の表は、定義のとおり', () => {
    for (const mood of MOODS) expect(readme).toContain(`| ${mood.name} | \`${mood.id}\` | ${mood.note} |`);
  });

  it('例に出している共有リンクは、既定の設定を開くリンク', () => {
    expect(llms).toContain(toShareUrl(DEFAULT_SETTINGS));
  });
});
