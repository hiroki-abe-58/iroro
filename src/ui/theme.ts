/**
 * 配色を CSS のカスタムプロパティにする。
 *
 * - --i-<役割> … iroro の画面（app.css）が使う。書き出す YAML の役割と同じ名前
 * - --g-…     … gassan の部品が使う。ここで役割から割り当てる
 *
 * ページ全体には、いま見ている表示（ライトかダーク）の配色を documentElement に書く。
 * 見本の枠には、その枠の表示の配色を style で渡す（カスタムプロパティは子孫に継がれるので、枠の中の部品だけが変わる）。
 */
import { useSyncExternalStore, type CSSProperties } from 'react';

import { ROLES, type Scheme, type SchemeColors } from '../engine/palette';

/** gassan の styles.css が表示ごとに持つ値のうち、配色から決まらないもの。 */
const GASSAN_SCHEME: Record<Scheme, Record<string, string>> = {
  light: {
    '--g-hover': '#00000010',
    '--g-shadow': '0 1px 2px rgb(0 0 0 / 0.06), 0 12px 32px -8px rgb(0 0 0 / 0.18), 0 32px 64px -24px rgb(0 0 0 / 0.22)',
  },
  dark: {
    '--g-hover': '#ffffff14',
    '--g-shadow': '0 1px 2px rgb(0 0 0 / 0.4), 0 16px 40px -8px rgb(0 0 0 / 0.55)',
  },
};

export function themeVars(colors: SchemeColors, scheme: Scheme): Record<string, string> {
  return {
    ...Object.fromEntries(ROLES.map((role) => [`--i-${role}`, colors[role]])),
    ...GASSAN_SCHEME[scheme],
    '--g-color-scheme': scheme,
    '--g-surface': colors.surface,
    '--g-fg': colors.text,
    '--g-fg-muted': colors['text-muted'],
    '--g-border': colors.border,
    '--g-border-strong': colors.outline,
    '--g-focus': colors.main,
    '--g-accent': colors.main,
    '--g-on-accent': colors['on-main'],
    // 条件を満たすまで押せないボタンの塗り。補足の文字の色は、面に対して文字の基準を満たしている
    '--g-accent-muted': colors['text-muted'],
    '--g-on-accent-muted': colors.surface,
    '--g-danger': colors.danger,
    '--g-on-danger': colors['on-danger'],
    '--g-success': colors.success,
    '--g-warning': colors.warning,
    '--g-info': colors.info,
  };
}

/** 見本の枠に渡す style。 */
export const themeStyle = (colors: SchemeColors, scheme: Scheme): CSSProperties =>
  ({ ...themeVars(colors, scheme), colorScheme: scheme }) as CSSProperties;

/** ページ全体に配色を書く。 */
export function applyTheme(colors: SchemeColors, scheme: Scheme): void {
  const root = document.documentElement;
  for (const [name, value] of Object.entries(themeVars(colors, scheme))) root.style.setProperty(name, value);
  root.style.colorScheme = scheme;
}

/* -------------------------------------------------------------------------- */
/* いま見ている表示                                                           */
/* -------------------------------------------------------------------------- */

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

/**
 * ライトかダークか。<html data-theme> があればそれに従い（Claude のアーティファクトは、見ている人の表示をここに書く）、
 * 無ければ OS の設定に従う。data-theme は読むだけで、こちらからは書かない。
 */
export function currentScheme(): Scheme {
  const forced = document.documentElement.dataset.theme;
  if (forced === 'light' || forced === 'dark') return forced;
  return darkQuery.matches ? 'dark' : 'light';
}

function subscribe(listener: () => void): () => void {
  darkQuery.addEventListener('change', listener);
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => {
    darkQuery.removeEventListener('change', listener);
    observer.disconnect();
  };
}

export const useScheme = (): Scheme => useSyncExternalStore(subscribe, currentScheme);
