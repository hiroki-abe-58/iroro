/**
 * 配色を CSS のカスタムプロパティとして書き出す。そのままスタイルシートに貼れる形にする。
 * ライトを既定にし、ダークは prefers-color-scheme で切り替える（どのブラウザでも同じに働く書き方）。
 */
import { verdictOf } from './document';
import { toShareUrl } from './link';
import { ROLES, type SchemeColors } from './palette';
import type { Result } from './result';

/** 役割の名前に付ける接頭辞（--color-main、--color-on-main、…）。 */
const PREFIX = '--color-';

const declarations = (colors: SchemeColors, indent: string): string[] =>
  ROLES.map((role) => `${indent}${PREFIX}${role}: ${colors[role]};`);

export function toCss(result: Result): string {
  return [
    `/* iroro の配色。画面で確かめる: ${toShareUrl(result.settings)} */`,
    `/* ${verdictOf(result)} */`,
    ':root {',
    '  color-scheme: light dark;',
    ...declarations(result.palette.light, '  '),
    '}',
    '',
    '@media (prefers-color-scheme: dark) {',
    '  :root {',
    ...declarations(result.palette.dark, '    '),
    '  }',
    '}',
    '',
  ].join('\n');
}
