/**
 * 画面の文言。エンジンは文言を持たない（役割や設定の識別子だけを返す）ので、表示名はここで引く。
 */
import { truncateRatio, type CheckKind } from '../engine/evidence';
import type { BaseRole, Family, HarmonyId, Level, Scheme, Tint } from '../engine/palette';

export const SCHEME_LABELS: Record<Scheme, string> = { light: 'ライト', dark: 'ダーク' };

export const LEVEL_LABELS: Record<Level, string> = { AA: 'AA（標準）', AAA: 'AAA（より厳しい）' };

export const TINT_LABELS: Record<Tint, string> = { neutral: '無彩色', soft: 'ほんのり', strong: 'しっかり' };

export const HARMONY_LABELS: Record<HarmonyId, string> = {
  analogous: '類似色',
  triadic: 'トライアド',
  'split-complementary': '分裂補色',
  complementary: '補色',
};

export const BASE_LABELS: Record<BaseRole, string> = {
  background: 'ページの背景',
  surface: 'カードの面',
  'surface-variant': '控えめな面',
  border: '区切りの線（飾り）',
  outline: '入力欄の枠',
  text: '本文',
  'text-muted': '補足の文字',
};

export const FAMILY_LABELS: Record<Family, string> = {
  main: 'メイン',
  accent: 'アクセント',
  success: '成功',
  warning: '注意',
  danger: '危険',
  info: '情報',
};

export const KIND_LABELS: Record<CheckKind, string> = { text: '文字', 'non-text': '非テキスト' };

/** 角度を符号つきで書く（+30° / −30° / 180°）。180° は向きが無い。 */
export const formatShift = (shift: number): string =>
  Math.abs(shift) === 180 ? '180°' : `${shift > 0 ? '+' : '−'}${String(Math.abs(shift))}°`;

/** 比を「4.61:1」の形で書く。小数 2 桁に切り捨ててそろえる（届いていない値を、届いたように見せない）。 */
export const formatRatio = (ratio: number): string => `${truncateRatio(ratio).toFixed(2)}:1`;
