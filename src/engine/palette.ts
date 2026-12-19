/**
 * 配色を導く。好きな色（種）を 1 つ受け取り、ライトとダークの両方の色を役割ごとに返す。
 *
 * 好きな色を選べても、文字が読めなければ意味がない。ここでは種の色相と彩度を保ったまま明度だけを動かし、
 * WCAG 2.2 のコントラスト比を満たす色を導く（ライトは暗い方へ、ダークは明るい方へ。種が満たしていれば種のまま）。
 * 黄色のように明るい色は、白い面の上で 4.5:1 を取るために、からし色まで暗くなる。読めることを優先した結果である。
 *
 * 導いた色が本当に基準を満たすかは、evidence.ts が出来上がった色から改めて測る（ここでの計算を信用しない）。
 */
import { contrastRatio, fitLightness, hexToOklch, oklchToHex, rotateHue, type Oklch } from './color';

export type Scheme = 'light' | 'dark';
export const SCHEMES: readonly Scheme[] = ['light', 'dark'];

/** 適合レベル。文字のコントラスト比の基準が変わる（AA は達成基準 1.4.3、AAA は 1.4.6）。 */
export type Level = 'AA' | 'AAA';
export const LEVELS: readonly Level[] = ['AA', 'AAA'];

/** 背景の色づけ。neutral は無彩色、soft は種の色相をうっすら、strong ははっきり混ぜる。 */
export type Tint = 'neutral' | 'soft' | 'strong';
export const TINTS: readonly Tint[] = ['neutral', 'soft', 'strong'];

export interface Settings {
  /** 好きな色（'#rrggbb'） */
  seed: string;
  /** アクセントの色相を、種から何度ずらすか（HARMONIES の shift のどれか） */
  accentShift: number;
  level: Level;
  tint: Tint;
}

/* -------------------------------------------------------------------------- */
/* 基準                                                                       */
/* -------------------------------------------------------------------------- */

/** 文字のコントラスト比の下限（大きな文字の緩和は使わない。どの大きさの文字にも使えるようにする）。 */
export const TEXT_MIN: Record<Level, number> = { AA: 4.5, AAA: 7 };
/** 非テキスト（入力欄の枠など、部品を見分けるのに要る線）の下限。達成基準 1.4.11。AAA に上乗せの基準は無い。 */
export const NON_TEXT_MIN = 3;
/** 基準にちょうど張り付かせない。描画（アンチエイリアス）と丸めの誤差のぶんの余裕。 */
const MARGIN = 0.1;
/** 淡い面の上の文字は、レベルによらず 7:1 を目標にする。長い文を載せる場所なので。 */
const ON_SOFT_TARGET = 7;

/* -------------------------------------------------------------------------- */
/* 役割                                                                       */
/* -------------------------------------------------------------------------- */

/** ベース（面・線・文字）。 */
export const BASE_ROLES = ['background', 'surface', 'surface-variant', 'border', 'outline', 'text', 'text-muted'] as const;
export type BaseRole = (typeof BASE_ROLES)[number];

/** 色の系統。どれも「色・その上の文字・淡い面・淡い面の上の文字」の 4 つを持つ。 */
export const FAMILIES = ['main', 'accent', 'success', 'warning', 'danger', 'info'] as const;
export type Family = (typeof FAMILIES)[number];
/** 系統 F が持つ 4 つの役割。 */
export type RolesOf<F extends Family> = F | `on-${F}` | `${F}-soft` | `on-${F}-soft`;

export type Role = BaseRole | RolesOf<Family>;
export type SchemeColors = Record<Role, string>;

/** 文字が載る面。文字と系統の色は、この 3 つのどれに載せても基準を満たす。 */
export const SURFACE_ROLES = ['background', 'surface', 'surface-variant'] as const satisfies readonly BaseRole[];

export const familyRoles = <F extends Family>(family: F): readonly [F, `on-${F}`, `${F}-soft`, `on-${F}-soft`] => [
  family,
  `on-${family}`,
  `${family}-soft`,
  `on-${family}-soft`,
];

/** 書き出しと表示の順。 */
export const ROLES: readonly Role[] = [...BASE_ROLES, ...FAMILIES.flatMap(familyRoles)];

/* -------------------------------------------------------------------------- */
/* 配色の型（アクセントの色相）                                               */
/* -------------------------------------------------------------------------- */

export type HarmonyId = 'analogous' | 'triadic' | 'split-complementary' | 'complementary';

export interface Harmony {
  id: HarmonyId;
  /** 種の色相からずらす角度（OKLCH の色相。度） */
  shift: number;
}

/** アクセントの候補。色相環の上で、種から近い順に両側へ並べる。 */
export const HARMONIES: readonly Harmony[] = [
  { id: 'analogous', shift: 30 },
  { id: 'analogous', shift: -30 },
  { id: 'triadic', shift: 120 },
  { id: 'triadic', shift: -120 },
  { id: 'split-complementary', shift: 150 },
  { id: 'split-complementary', shift: -150 },
  { id: 'complementary', shift: 180 },
];

export const harmonyOf = (shift: number): Harmony | undefined => HARMONIES.find((harmony) => harmony.shift === shift);

/* -------------------------------------------------------------------------- */
/* ベース（面・線・文字）                                                     */
/* -------------------------------------------------------------------------- */

/** 無彩色のときの明度。面は固定、文字と枠はここから基準を満たすまで動かす。 */
const BASE_LIGHTNESS: Record<Scheme, Record<BaseRole, number>> = {
  light: { background: 0.985, surface: 1, 'surface-variant': 0.955, border: 0.9, outline: 0.62, text: 0.21, 'text-muted': 0.5 },
  // ダークでは面を「暗い上にさらに暗く」ではなく、手前の面ほど明るくして分ける
  dark: { background: 0.17, surface: 0.21, 'surface-variant': 0.255, border: 0.3, outline: 0.55, text: 0.95, 'text-muted': 0.74 },
};

interface TintSpec {
  /** 面と線に足す彩度（OKLCH の C）。種の彩度は超えない（灰色を選べば灰色のまま） */
  surface: number;
  /** 文字に足す彩度 */
  text: number;
  /** 面の明度をずらす量 */
  shift: Record<Scheme, number>;
  /** 淡い面。背景と同じ明るさのままだと、色づけた背景に溶けて見分けられない */
  soft: Record<Scheme, { l: number; c: number }>;
}

const TINT_SPECS: Record<Tint, TintSpec> = {
  neutral: {
    surface: 0,
    text: 0,
    shift: { light: 0, dark: 0 },
    soft: { light: { l: 0.95, c: 0.04 }, dark: { l: 0.3, c: 0.06 } },
  },
  soft: {
    surface: 0.012,
    text: 0.02,
    shift: { light: 0, dark: 0 },
    soft: { light: { l: 0.93, c: 0.05 }, dark: { l: 0.3, c: 0.06 } },
  },
  strong: {
    surface: 0.04,
    text: 0.035,
    shift: { light: -0.03, dark: 0.01 },
    soft: { light: { l: 0.88, c: 0.06 }, dark: { l: 0.34, c: 0.07 } },
  },
};

/** 色づけの重み。カードの面（surface）は軽くして、色づけた背景より手前に浮かせる。 */
const SURFACE_WEIGHT: Record<(typeof SURFACE_ROLES)[number] | 'border', number> = {
  background: 1,
  surface: 0.35,
  'surface-variant': 1,
  border: 1,
};

/** 明度を動かす先。ライトは黒へ、ダークは白へ。 */
const toward = (scheme: Scheme): 0 | 1 => (scheme === 'light' ? 0 : 1);

const passesOn =
  (backgrounds: readonly string[], min: number) =>
  (hex: string): boolean =>
    backgrounds.every((bg) => contrastRatio(hex, bg) >= min + MARGIN);

function deriveBase(seed: Oklch, scheme: Scheme, level: Level, tint: Tint): Record<BaseRole, string> {
  const spec = TINT_SPECS[tint];
  const lightness = BASE_LIGHTNESS[scheme];
  const plane = (role: keyof typeof SURFACE_WEIGHT): string =>
    oklchToHex({
      l: lightness[role] + spec.shift[scheme] * SURFACE_WEIGHT[role],
      c: Math.min(seed.c, spec.surface * SURFACE_WEIGHT[role]),
      h: seed.h,
    });
  const background = plane('background');
  const surface = plane('surface');
  const surfaceVariant = plane('surface-variant');
  const surfaces = [background, surface, surfaceVariant];
  const ink = (role: 'text' | 'text-muted' | 'outline', chroma: number, min: number): string =>
    fitLightness({ l: lightness[role], c: Math.min(seed.c, chroma), h: seed.h }, toward(scheme), passesOn(surfaces, min));
  return {
    background,
    surface,
    'surface-variant': surfaceVariant,
    border: plane('border'),
    outline: ink('outline', spec.surface, NON_TEXT_MIN),
    text: ink('text', spec.text, TEXT_MIN[level]),
    'text-muted': ink('text-muted', spec.text, TEXT_MIN[level]),
  };
}

/* -------------------------------------------------------------------------- */
/* 系統（メイン・アクセント・意味の色）                                       */
/* -------------------------------------------------------------------------- */

/**
 * 意味の色の種。色相は意味そのもの（赤は危険、緑は成功）なので、好きな色に寄せない。
 * 明度はここから基準を満たすまで動く。
 */
const SEMANTIC_SEEDS: Record<Exclude<Family, 'main' | 'accent'>, Record<Scheme, Oklch>> = {
  success: { light: { l: 0.52, c: 0.14, h: 152 }, dark: { l: 0.78, c: 0.15, h: 152 } },
  warning: { light: { l: 0.54, c: 0.13, h: 65 }, dark: { l: 0.82, c: 0.14, h: 80 } },
  danger: { light: { l: 0.5, c: 0.19, h: 27 }, dark: { l: 0.72, c: 0.16, h: 25 } },
  info: { light: { l: 0.5, c: 0.16, h: 255 }, dark: { l: 0.76, c: 0.12, h: 255 } },
};

function deriveFamily<F extends Family>(
  family: F,
  seed: Oklch,
  scheme: Scheme,
  surfaces: readonly string[],
  level: Level,
  tint: Tint,
): Record<RolesOf<F>, string> {
  const softTone = TINT_SPECS[tint].soft[scheme];
  const soft = oklchToHex({ l: softTone.l, c: Math.min(seed.c, softTone.c), h: seed.h });
  const onSoftSeed: Oklch =
    scheme === 'light'
      ? { l: 0.4, c: Math.min(seed.c, 0.12), h: seed.h }
      : { l: 0.9, c: Math.min(seed.c, 0.08), h: seed.h };
  const onSoft = fitLightness(onSoftSeed, toward(scheme), passesOn([soft], Math.max(ON_SOFT_TARGET, TEXT_MIN[level])));
  // 色の上の文字。ライトは白、ダークはどの面よりも暗い色（面に対して通る色の上では必ず通る）
  const on = scheme === 'light' ? '#ffffff' : oklchToHex({ l: 0.15, c: Math.min(seed.c, 0.03), h: seed.h });
  // 色は、面の上の文字やリンクとしても、塗りとして文字を載せても読めるようにする
  const color = fitLightness(seed, toward(scheme), passesOn([...surfaces, on], TEXT_MIN[level]));
  const [colorRole, onRole, softRole, onSoftRole] = familyRoles(family);
  return { [colorRole]: color, [onRole]: on, [softRole]: soft, [onSoftRole]: onSoft } as Record<RolesOf<F>, string>;
}

/* -------------------------------------------------------------------------- */
/* 配色                                                                       */
/* -------------------------------------------------------------------------- */

export type Palette = Record<Scheme, SchemeColors>;

/** アクセントの種。種の明度と彩度のまま、色相だけを回す。 */
const rotated = (seed: Oklch, shift: number): Oklch => ({ l: seed.l, c: seed.c, h: rotateHue(seed.h, shift) });

/** アクセントの種の色（候補の見本に使う）。 */
export const accentSeed = (seedHex: string, shift: number): string => oklchToHex(rotated(hexToOklch(seedHex), shift));

/** 片方の表示だけを導く（案の見本のように、いま見ている表示しか要らないときに使う）。 */
export function deriveScheme(settings: Settings, scheme: Scheme): SchemeColors {
  const seed = hexToOklch(settings.seed);
  const base = deriveBase(seed, scheme, settings.level, settings.tint);
  const surfaces = SURFACE_ROLES.map((role) => base[role]);
  const family = <F extends Family>(name: F, familySeed: Oklch) =>
    deriveFamily(name, familySeed, scheme, surfaces, settings.level, settings.tint);
  return {
    ...base,
    ...family('main', seed),
    ...family('accent', rotated(seed, settings.accentShift)),
    ...family('success', SEMANTIC_SEEDS.success[scheme]),
    ...family('warning', SEMANTIC_SEEDS.warning[scheme]),
    ...family('danger', SEMANTIC_SEEDS.danger[scheme]),
    ...family('info', SEMANTIC_SEEDS.info[scheme]),
  };
}

export function derivePalette(settings: Settings): Palette {
  return { light: deriveScheme(settings, 'light'), dark: deriveScheme(settings, 'dark') };
}
