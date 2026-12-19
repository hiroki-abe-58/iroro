/**
 * 設定（好きな色・アクセント・適合レベル・背景の色づけ）の既定と、保存・復元。
 * 保存先はこのブラウザの localStorage。使えない環境（プライベートブラウズなど）でも、既定の設定で動く。
 */
import { normalizeHex } from '../engine/color';
import { HARMONIES, LEVELS, TINTS, type Settings } from '../engine/palette';

export const DEFAULT_SETTINGS: Settings = { seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' };

const STORAGE_KEY = 'iroro-settings';

/** 外から来た値（保存してあった値・受け渡された値）を設定として読む。欠けた項目や読めない値は既定で埋める。 */
export function parseSettings(value: unknown): Settings {
  if (typeof value !== 'object' || value === null) return DEFAULT_SETTINGS;
  const raw = value as Partial<Record<keyof Settings, unknown>>;
  return {
    seed: (typeof raw.seed === 'string' ? normalizeHex(raw.seed) : null) ?? DEFAULT_SETTINGS.seed,
    accentShift: HARMONIES.find((harmony) => harmony.shift === raw.accentShift)?.shift ?? DEFAULT_SETTINGS.accentShift,
    level: LEVELS.find((level) => level === raw.level) ?? DEFAULT_SETTINGS.level,
    tint: TINTS.find((tint) => tint === raw.tint) ?? DEFAULT_SETTINGS.tint,
  };
}

export function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? parseSettings(JSON.parse(raw)) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * 起動時の設定。handedOver は、Claude のアーティファクトの版が上がる前の画面から受け渡された値（window.claude.hot）。
 * それが設定の形をしていれば優先し、無ければ保存してある設定で始める。
 */
export function initialSettings(handedOver: unknown): Settings {
  const isSettings = typeof handedOver === 'object' && handedOver !== null && 'seed' in handedOver;
  return isSettings ? parseSettings(handedOver) : loadSettings();
}

export function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* 保存できなくても、この画面の中では切り替わる */
  }
}
