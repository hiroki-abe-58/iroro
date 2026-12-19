/**
 * 導いた配色が基準を満たすことを、出来上がった色から測り直す。
 *
 * 基準は WCAG 2.2（ISO/IEC 40500:2025）の 3 つの達成基準。
 *   1.4.3  コントラスト（最低限）   AA   文字は 4.5:1 以上
 *   1.4.6  コントラスト（高度）     AAA  文字は 7:1 以上
 *   1.4.11 非テキストのコントラスト AA   部品を見分けるのに要る線は、隣り合う色に対して 3:1 以上
 * 大きな文字の緩和（3:1 / 4.5:1）は使わない。どの大きさの文字にも使える色だけを「適合」とする。
 */
import { apcaContrast } from './apca';
import { contrastRatio } from './color';
import {
  FAMILIES,
  NON_TEXT_MIN,
  SURFACE_ROLES,
  TEXT_MIN,
  familyRoles,
  type Level,
  type Role,
  type SchemeColors,
} from './palette';

export type CheckKind = 'text' | 'non-text';
export type Criterion = '1.4.3' | '1.4.6' | '1.4.11';

/** 前景の色と、それが載る面。 */
export interface Pairing {
  fg: Role;
  on: readonly Role[];
  kind: CheckKind;
}

export const PAIRINGS: readonly Pairing[] = [
  { fg: 'text', on: SURFACE_ROLES, kind: 'text' },
  { fg: 'text-muted', on: SURFACE_ROLES, kind: 'text' },
  { fg: 'outline', on: SURFACE_ROLES, kind: 'non-text' },
  ...FAMILIES.flatMap((family): Pairing[] => {
    const [color, on, soft, onSoft] = familyRoles(family);
    return [
      { fg: color, on: SURFACE_ROLES, kind: 'text' },
      { fg: on, on: [color], kind: 'text' },
      { fg: onSoft, on: [soft], kind: 'text' },
    ];
  }),
];

/** その種類の組に課す達成基準と、比の下限。 */
export function requirement(kind: CheckKind, level: Level): { criterion: Criterion; min: number } {
  if (kind === 'non-text') return { criterion: '1.4.11', min: NON_TEXT_MIN };
  return { criterion: level === 'AAA' ? '1.4.6' : '1.4.3', min: TEXT_MIN[level] };
}

export interface Check {
  fg: Role;
  /** 載りうる面のうち、比がいちばん小さい面（最も厳しい組で判定する） */
  bg: Role;
  kind: CheckKind;
  criterion: Criterion;
  min: number;
  /** WCAG 2.2 のコントラスト比 */
  ratio: number;
  /** APCA の Lc（絶対値）。参考値で、合否には使わない */
  apca: number;
  pass: boolean;
}

export function checkScheme(colors: SchemeColors, level: Level): Check[] {
  return PAIRINGS.map(({ fg, on, kind }) => {
    const worst = on
      .map((bg) => ({ bg, ratio: contrastRatio(colors[fg], colors[bg]) }))
      .reduce((a, b) => (b.ratio < a.ratio ? b : a));
    const { criterion, min } = requirement(kind, level);
    return {
      fg,
      bg: worst.bg,
      kind,
      criterion,
      min,
      ratio: worst.ratio,
      apca: Math.abs(apcaContrast(colors[fg], colors[worst.bg])),
      pass: worst.ratio >= min,
    };
  });
}

/**
 * 比を小数 2 桁に切り捨てる。四捨五入しないのは、4.499 を「4.50（適合）」と見せないため
 * （WCAG は基準の値を丸めずにしきい値として扱う）。
 */
export const truncateRatio = (ratio: number): number => Math.floor(ratio * 100) / 100;

/** Lc は小数 1 桁に丸める。 */
export const roundLc = (lc: number): number => Math.round(lc * 10) / 10;
