import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

import { hexToOklch, oklchToHex } from '../src/engine/color';
import { MOODS, MOOD_IDS, findMood, lookOf, moodWith, sameLook, searchMoods, tonedLook, type Mood, type MoodId } from '../src/engine/mood';
import { renderMoods } from '../src/engine/output';
import { LEVELS } from '../src/engine/palette';
import { readRequest } from '../src/engine/request';
import { allChecks, buildResult } from '../src/engine/result';
import { DEFAULT_SETTINGS, readSettings } from '../src/engine/settings';

const moodOf = (id: MoodId): Mood => {
  const mood = MOODS.find((item) => item.id === id);
  if (!mood) throw new Error(`雰囲気が無い: ${id}`);
  return mood;
};

/** 色相環をひと回りする、はっきりした色。 */
const HUES = Array.from({ length: 72 }, (_, index) => oklchToHex({ l: 0.6, c: 0.15, h: index * 5 }));

const hueGap = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180);

describe('雰囲気の定義', () => {
  it('id の並びのとおりに 12 語あり、名前は重ならない', () => {
    expect(MOODS.map((mood) => mood.id)).toEqual([...MOOD_IDS]);
    expect(MOODS).toHaveLength(12);
    expect(new Set(MOODS.map((mood) => mood.name)).size).toBe(MOODS.length);
  });

  it('どの案も、そのまま設定として読める（色は小文字の 6 桁、アクセントと色づけは選べる値）', () => {
    for (const mood of MOODS) {
      for (const look of mood.looks) {
        expect(readSettings(lookOf(look)), `${mood.id} / ${look.name}`).toEqual({
          ok: true,
          settings: { ...lookOf(look), level: DEFAULT_SETTINGS.level },
        });
      }
    }
  });

  it('どの案も、AA でも AAA でも、すべての組が基準を満たす', () => {
    for (const mood of MOODS) {
      for (const look of mood.looks) {
        for (const level of LEVELS) {
          const failed = allChecks(buildResult({ ...lookOf(look), level })).filter((check) => !check.pass);
          expect(failed, `${mood.id} / ${look.name} / ${level}`).toEqual([]);
        }
      }
    }
  });

  it('案の名前と色は、雰囲気の中で重ならない', () => {
    for (const mood of MOODS) {
      expect(new Set(mood.looks.map((look) => look.name)).size, mood.id).toBe(mood.looks.length);
      expect(new Set(mood.looks.map((look) => look.seed)).size, mood.id).toBe(mood.looks.length);
    }
  });

  it('何も選んでいないときの配色（既定の設定）は、モダンの先頭の案', () => {
    expect(moodWith(DEFAULT_SETTINGS)?.id).toBe('modern');
    expect(sameLook(moodOf('modern').looks[0], DEFAULT_SETTINGS)).toBe(true);
  });

  it('どの雰囲気の案でもない配色からは、雰囲気を決めない', () => {
    expect(moodWith({ seed: '#123456', accentShift: 30, tint: 'neutral' })).toBeUndefined();
  });
});

describe('tonedLook（いまの色を、雰囲気に寄せる）', () => {
  it('色相を保ったまま、その雰囲気の調子にする', () => {
    for (const mood of MOODS) {
      for (const seed of HUES) {
        const toned = tonedLook(seed, mood);
        expect(hueGap(hexToOklch(toned.seed).h, hexToOklch(seed).h), `${mood.id} / ${seed}`).toBeLessThan(6);
        expect(hexToOklch(toned.seed).l, `${mood.id} / ${seed}`).toBeCloseTo(mood.tone.l, 1);
        expect(toned).toMatchObject({ accentShift: mood.tone.accentShift, tint: mood.tone.tint });
      }
    }
  });

  it('寄せた色をもう一度寄せても、同じ色のまま（画面が、選んだ案を選ばれたものとして示せる）', () => {
    for (const mood of MOODS) {
      for (const seed of HUES) {
        const once = tonedLook(seed, mood);
        expect(tonedLook(once.seed, mood), `${mood.id} / ${seed}`).toEqual(once);
      }
    }
  });

  it('灰色は灰色のまま、明度だけを寄せる', () => {
    const { l, c } = hexToOklch(tonedLook('#808080', moodOf('pastel')).seed);
    expect(c).toBeLessThan(0.005);
    expect(l).toBeCloseTo(moodOf('pastel').tone.l, 1);
  });
});

describe('findMood（id か名前から、雰囲気を 1 つ決める）', () => {
  it('id でも、日本語の名前でも、大文字や半角カタカナでも決まる', () => {
    for (const word of ['retro', 'RETRO', ' Retro ', 'レトロ', 'ﾚﾄﾛ']) expect(findMood(word)?.id, word).toBe('retro');
    expect(findMood('和')?.id).toBe('japanese');
    expect(findMood('y2k')?.id).toBe('y2k');
  });

  it('近い言葉（keywords）では決めない。どれを指すかが 1 つに決まらないので', () => {
    expect(findMood('かわいい')).toBeUndefined();
    expect(findMood('')).toBeUndefined();
    expect(findMood(42)).toBeUndefined();
  });
});

describe('searchMoods（打った言葉に近い雰囲気を探す）', () => {
  const ids = (query: string): MoodId[] => searchMoods(query).map((mood) => mood.id);

  it('何も打っていなければ、すべて', () => {
    expect(ids('')).toEqual([...MOOD_IDS]);
    expect(ids('  ')).toEqual([...MOOD_IDS]);
  });

  it('近い言葉から探し、その言葉らしい雰囲気を先に出す', () => {
    expect(ids('かわいい')).toEqual(['pastel', 'y2k', 'pop']);
    expect(ids('高級感')).toEqual(['elegant', 'chic']);
    expect(ids('かっこいい')).toEqual(['modern', 'cyber']);
    expect(ids('信頼')).toEqual(['business']);
  });

  it('カタカナとひらがな、全角と半角、大文字と小文字の違いを問わない', () => {
    expect(ids('カワイイ')).toEqual(ids('かわいい'));
    expect(ids('ｙ２ｋ')).toEqual(['y2k']);
    expect(ids('れとろ')).toEqual(['retro']);
    expect(ids('Retro')).toEqual(['retro']);
  });

  it('文の中の言葉や、打ちかけの言葉でも当たる', () => {
    expect(ids('かわいい感じにしたい')[0]).toBe('pastel');
    expect(ids('なつかし')).toEqual(['retro']);
  });

  it('名前そのものを打てば、その雰囲気が先頭に来る', () => {
    expect(ids('和')[0]).toBe('japanese');
    expect(ids('ポップ')[0]).toBe('pop');
  });

  it('辞書に無い言葉は、当たらない', () => {
    expect(ids('ふにゃふにゃ')).toEqual([]);
  });
});

describe('readRequest（雰囲気つきの頼みを、設定にする）', () => {
  const retro = moodOf('retro');

  it('雰囲気だけなら、その雰囲気の先頭の案', () => {
    expect(readRequest({ mood: 'retro' })).toEqual({ ok: true, settings: { ...lookOf(retro.looks[0]), level: 'AA' } });
    expect(readRequest({ mood: 'レトロ', level: 'AAA' })).toEqual({ ok: true, settings: { ...lookOf(retro.looks[0]), level: 'AAA' } });
  });

  it('好きな色も渡すと、その色をその雰囲気に寄せる', () => {
    expect(readRequest({ mood: 'retro', seed: '3346d3' })).toEqual({
      ok: true,
      settings: { ...tonedLook('#3346d3', retro), level: 'AA' },
    });
  });

  it('アクセントと色づけを渡せば、雰囲気が決める値よりそちらを使う', () => {
    expect(readRequest({ mood: 'retro', accentShift: '-30', tint: 'neutral' })).toEqual({
      ok: true,
      settings: { seed: retro.looks[0].seed, accentShift: -30, level: 'AA', tint: 'neutral' },
    });
  });

  it('雰囲気が無ければ、設定をそのまま読む', () => {
    expect(readRequest({ seed: 'f0d100' })).toEqual(readSettings({ seed: 'f0d100' }));
  });

  it('読めない雰囲気は、ほかの読めない項目と一緒に返す（別の雰囲気に置き換えない）', () => {
    const reading = readRequest({ mood: 'かわいい', tint: 'pink' });
    expect(reading.ok).toBe(false);
    if (reading.ok) return;
    expect(reading.problems.map((problem) => [problem.key, problem.received])).toEqual([
      ['mood', 'かわいい'],
      ['tint', 'pink'],
    ]);
  });
});

describe('renderMoods（雰囲気の一覧の書き出し）', () => {
  interface Listed {
    moods: Record<string, { name: string; note: string; keywords: string[]; looks: Record<string, unknown>[] }>;
  }

  it('YAML と JSON は同じ内容で、雰囲気と案を定義のとおりに挙げる', () => {
    const yaml = parse(renderMoods('yaml')) as Listed;
    expect(yaml).toEqual(JSON.parse(renderMoods('json')));
    expect(Object.keys(yaml.moods)).toEqual([...MOOD_IDS]);
    for (const mood of MOODS) {
      expect(yaml.moods[mood.id]).toEqual({
        name: mood.name,
        note: mood.note,
        keywords: mood.keywords,
        looks: mood.looks.map((look) => ({ name: look.name, seed: look.seed, 'accent-hue-shift': look.accentShift, tint: look.tint })),
      });
    }
  });
});
