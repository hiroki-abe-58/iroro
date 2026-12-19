/**
 * 設定（好きな色・アクセント・適合レベル・背景の色づけ）の既定と、外から来た値の読み取り。
 *
 * 読み方は 2 つある。欠けた項目を既定で埋めるのは、どちらも同じ。
 * - parseSettings: 読めない項目も既定で埋める。画面が使う（保存してあった値や共有リンクが壊れていても、動き続ける）
 * - readSettings:  読めない項目を、何が違うかと一緒に返す。CLI と MCP が使う（頼まれた色と違う色を、黙って返さない）
 */
import { HEX_FORM, normalizeHex } from './color';
import { requirement } from './evidence';
import { choicesText, pickOne, type Problem } from './input';
import { HARMONIES, LEVELS, TINTS, harmonyOf, type Settings } from './palette';

export const DEFAULT_SETTINGS: Settings = { seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' };

/** 項目の意味（CLI のヘルプと、MCP の引数の説明に使う）。 */
export const SETTING_GUIDE: { readonly [K in keyof Settings]: string } = {
  seed: `好きな色。${HEX_FORM}`,
  // 候補は両側に対で並ぶ（±30 など）ので、正の側だけを挙げて、対があれば ± を付ける
  accentShift: `アクセントの色相を、好きな色から何度ずらすか。${HARMONIES.filter(({ shift }) => shift > 0)
    .map(({ id, shift }) => `${harmonyOf(-shift) ? '±' : ''}${String(shift)} は ${id}`)
    .join('、')}`,
  level: `適合レベル。文字のコントラスト比が、${LEVELS.map((level) => {
    const { criterion, min } = requirement('text', level);
    return `${level} は ${String(min)}:1 以上（達成基準 ${criterion}）`;
  }).join('、')}`,
  tint: '背景の色づけ。neutral は無彩色、soft は好きな色をうっすら、strong ははっきり混ぜる',
};

/** 外から来た設定。どの項目も、欠けていたり、型が違ったりしうる。 */
export type SettingsInput = { readonly [K in keyof Settings]?: unknown };

/** アクセントのずれとして選べる角度。 */
export const ACCENT_SHIFTS: readonly number[] = HARMONIES.map((harmony) => harmony.shift);

interface Field<T> {
  /** 値を読む。読めなければ undefined */
  read: (raw: unknown) => T | undefined;
  /** 読める値の説明 */
  expected: string;
}

/** 数か、数として読める文字列（CLI と URL からは文字列で来る）。 */
const toNumber = (raw: unknown): number =>
  typeof raw === 'number' ? raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : Number.NaN;

const FIELDS: { readonly [K in keyof Settings]: Field<Settings[K]> } = {
  seed: {
    read: (raw) => (typeof raw === 'string' ? (normalizeHex(raw) ?? undefined) : undefined),
    expected: HEX_FORM,
  },
  accentShift: {
    read: (raw) => ACCENT_SHIFTS.find((shift) => shift === toNumber(raw)),
    expected: choicesText(ACCENT_SHIFTS),
  },
  level: { read: pickOne(LEVELS), expected: choicesText(LEVELS) },
  tint: { read: pickOne(TINTS), expected: choicesText(TINTS) },
};

/** 項目ごとに読む。欠けた項目と読めなかった項目は defaults で埋め、読めなかった項目の名前を unreadable に入れる。 */
function read(input: SettingsInput, defaults: Settings): { settings: Settings; unreadable: (keyof Settings)[] } {
  const unreadable: (keyof Settings)[] = [];
  const pick = <K extends keyof Settings>(key: K): Settings[K] => {
    const raw = input[key];
    const value = raw === undefined ? undefined : FIELDS[key].read(raw);
    if (raw !== undefined && value === undefined) unreadable.push(key);
    return value ?? defaults[key];
  };
  const settings = { seed: pick('seed'), accentShift: pick('accentShift'), level: pick('level'), tint: pick('tint') };
  return { settings, unreadable };
}

/** 読めない項目も既定で埋めて、設定にする。オブジェクトでなければ、既定の設定。 */
export function parseSettings(value: unknown): Settings {
  return read(typeof value === 'object' && value !== null ? value : {}, DEFAULT_SETTINGS).settings;
}

/** 読めなかった項目。 */
export interface SettingsProblem extends Problem {
  key: keyof Settings;
}

export type SettingsReading = { ok: true; settings: Settings } | { ok: false; problems: SettingsProblem[] };

/**
 * 読めない項目が 1 つでもあれば、設定にせず、その項目を返す。
 * defaults は、欠けた項目を埋める値（雰囲気を指定されたときは、その雰囲気の案で埋める）。
 */
export function readSettings(input: SettingsInput, defaults: Settings = DEFAULT_SETTINGS): SettingsReading {
  const { settings, unreadable } = read(input, defaults);
  if (unreadable.length === 0) return { ok: true, settings };
  return { ok: false, problems: unreadable.map((key) => ({ key, expected: FIELDS[key].expected, received: input[key] })) };
}
