/**
 * 外から来た頼み（CLI の引数・MCP の引数）を、設定にする。
 * 設定の 4 項目に加えて、雰囲気（mood）を受け取る。雰囲気は設定には残らず、色・アクセント・色づけを決めるのに使う。
 *
 * - 雰囲気だけ:       その雰囲気の代表の案（先頭の案）
 * - 雰囲気と好きな色: その色を、その雰囲気の調子に寄せる
 * - アクセントや色づけを一緒に渡せば、雰囲気が決める値よりそちらを使う
 */
import { choicesText, type Problem } from './input';
import { MOOD_IDS, findMood, lookOf, tonedLook, type Mood } from './mood';
import type { Settings } from './palette';
import { DEFAULT_SETTINGS, readSettings, type SettingsInput } from './settings';

export interface RequestInput extends SettingsInput {
  readonly mood?: unknown;
}

/** 読めなかった項目。 */
export interface RequestProblem extends Problem {
  key: keyof Settings | 'mood';
}

export type RequestReading = { ok: true; settings: Settings } | { ok: false; problems: RequestProblem[] };

/** 雰囲気として読める値の説明。 */
export const MOOD_FORM = `${choicesText(MOOD_IDS)}（'レトロ' のような日本語の名前でもよい）`;

/** 欠けた項目を埋める値。好きな色が渡されていれば寄せる側の値、無ければ代表の案。 */
const defaultsFor = (mood: Mood, hasSeed: boolean): Settings => ({
  ...DEFAULT_SETTINGS,
  ...(hasSeed ? { accentShift: mood.tone.accentShift, tint: mood.tone.tint } : lookOf(mood.looks[0])),
});

export function readRequest({ mood: rawMood, ...input }: RequestInput): RequestReading {
  if (rawMood === undefined) return readSettings(input);

  const mood = findMood(rawMood);
  const hasSeed = input.seed !== undefined;
  // 雰囲気が読めなくても、ほかの項目の誤りは一緒に知らせる
  const reading = readSettings(input, mood ? defaultsFor(mood, hasSeed) : DEFAULT_SETTINGS);
  if (!mood) {
    const unknown: RequestProblem = { key: 'mood', expected: MOOD_FORM, received: rawMood };
    return { ok: false, problems: [unknown, ...(reading.ok ? [] : reading.problems)] };
  }
  if (!reading.ok || !hasSeed) return reading;
  return { ok: true, settings: { ...reading.settings, seed: tonedLook(reading.settings.seed, mood).seed } };
}
