/**
 * 設定から、配色とその検証をまとめて出す。画面と書き出しは、どちらもこの結果だけを見る。
 */
import { checkScheme, type Check } from './evidence';
import { derivePalette, type Palette, type Scheme, type Settings } from './palette';

export interface Result {
  settings: Settings;
  palette: Palette;
  checks: Record<Scheme, Check[]>;
}

export function buildResult(settings: Settings): Result {
  const palette = derivePalette(settings);
  return {
    settings,
    palette,
    checks: {
      light: checkScheme(palette.light, settings.level),
      dark: checkScheme(palette.dark, settings.level),
    },
  };
}

/** すべての組（ライトとダーク）。 */
export const allChecks = (result: Result): Check[] => [...result.checks.light, ...result.checks.dark];
