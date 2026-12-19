/**
 * 任意の 2 色のコントラストを、WCAG 2.2 の達成基準に照らす。
 * iroro が導いた配色に限らず、どんな前景と背景の組にも使える。
 */
import { apcaContrast } from './apca';
import { HEX_FORM, contrastRatio, normalizeHex } from './color';
import { requirement, roundLc, truncateRatio, type CheckKind, type Criterion } from './evidence';
import type { Problem } from './input';
import type { Level } from './palette';
import type { YamlValue } from './yaml';

/** 照らす達成基準。文字は AA（1.4.3）と AAA（1.4.6）、非テキストは AA（1.4.11）。 */
const REQUIREMENTS: readonly { kind: CheckKind; level: Level }[] = [
  { kind: 'text', level: 'AA' },
  { kind: 'text', level: 'AAA' },
  { kind: 'non-text', level: 'AA' },
];

export interface PairCheck {
  /** 前景（文字や線）の色（'#rrggbb'） */
  fg: string;
  /** 背景の色（'#rrggbb'） */
  bg: string;
  /** WCAG 2.2 のコントラスト比 */
  ratio: number;
  /** APCA の Lc（絶対値）。参考値で、合否には使わない */
  apca: number;
  criteria: { criterion: Criterion; level: Level; kind: CheckKind; min: number; pass: boolean }[];
}

/** fg と bg は '#rrggbb'。 */
export function checkPair(fg: string, bg: string): PairCheck {
  const ratio = contrastRatio(fg, bg);
  return {
    fg,
    bg,
    ratio,
    apca: Math.abs(apcaContrast(fg, bg)),
    criteria: REQUIREMENTS.map(({ kind, level }) => {
      const { criterion, min } = requirement(kind, level);
      return { criterion, level, kind, min, pass: ratio >= min };
    }),
  };
}

/** 読めなかった色。 */
export interface PairProblem extends Problem {
  key: 'fg' | 'bg';
}

export type PairReading = { ok: true; check: PairCheck } | { ok: false; problems: PairProblem[] };

/** 外から来た 2 色を読んで照らす。どちらかが色として読めなければ、その色を返す。 */
export function readPair(input: { fg: unknown; bg: unknown }): PairReading {
  const read = (raw: unknown): string | null => (typeof raw === 'string' ? normalizeHex(raw) : null);
  const fg = read(input.fg);
  const bg = read(input.bg);
  if (fg !== null && bg !== null) return { ok: true, check: checkPair(fg, bg) };
  const problems = (['fg', 'bg'] as const)
    .filter((key) => read(input[key]) === null)
    .map((key) => ({ key, expected: HEX_FORM, received: input[key] }));
  return { ok: false, problems };
}

/** 書き出すデータの形。比は切り捨て、Lc は丸める（配色の evidence と同じ扱い）。 */
export function toPairDocument(check: PairCheck): YamlValue {
  return {
    fg: check.fg,
    bg: check.bg,
    ratio: truncateRatio(check.ratio),
    'apca-lc': roundLc(check.apca),
    standard: 'WCAG 2.2',
    criteria: check.criteria.map(({ criterion, level, kind, min, pass }) => ({ criterion, level, kind, min, pass })),
  };
}

/** YAML の先頭に置く説明。 */
export const PAIR_COMMENTS: readonly string[] = [
  'fg（前景）と bg（背景）のコントラスト比を、WCAG 2.2 の達成基準に照らした結果。',
  'kind が text の行は文字、non-text の行は部品を見分けるのに要る線や印に課される。大きな文字の緩和は使わない。',
  'apca-lc は参考値で、合否には使わない。',
];
