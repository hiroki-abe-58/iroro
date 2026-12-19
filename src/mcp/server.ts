/**
 * MCP サーバー。配色を導く道具と、2 色を照らす道具を、AI のエージェントに渡す。
 * 計算は画面や CLI と同じもの（src/engine）を使う。
 */
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

import { version } from '../../package.json';
import { HEX_FORM } from '../engine/color';
import { readPair, type PairProblem } from '../engine/contrast';
import { describeProblem } from '../engine/input';
import { DATA_FORMATS, DEFAULT_FORMAT, PALETTE_FORMATS, renderPairCheck, renderPalette } from '../engine/output';
import { LEVELS, TINTS, type Settings } from '../engine/palette';
import { buildResult } from '../engine/result';
import { ACCENT_SHIFTS, DEFAULT_SETTINGS, SETTING_GUIDE, readSettings } from '../engine/settings';

/** サーバーにつないだ AI に、最初に伝える使い方。 */
const INSTRUCTIONS = [
  'iroro は、好きな色 1 色から、WCAG 2.2 のコントラスト比を満たす配色（ライトとダーク）を導く。',
  '配色が要るときは generate_palette を使う。返ってきた色は、役割の組（text を surface の上に、on-main を main の上に、など）のまま使う。組を変えたら、check_contrast で確かめ直す。',
  '返ってきた url を人に見せると、その配色を画面で確かめてもらえる。',
  '手元にある 2 色が読めるかどうかは、check_contrast で確かめる。',
].join('\n');

/** 引数としての呼び名。 */
const SETTING_ARGUMENTS: { readonly [K in keyof Settings]: string } = {
  seed: 'seed',
  accentShift: 'accent_shift',
  level: 'level',
  tint: 'tint',
};
const PAIR_ARGUMENTS: { readonly [K in PairProblem['key']]: string } = { fg: 'foreground', bg: 'background' };

const text = (value: string) => ({ content: [{ type: 'text' as const, text: value }] });
const failure = (lines: readonly string[]) => ({ ...text(lines.join('\n')), isError: true });

/** 計算するだけで、何も書き換えず、外にも出ていかない。同じ引数には同じ結果を返す。 */
const PURE = { readOnlyHint: true, idempotentHint: true, openWorldHint: false };

export function createServer(): McpServer {
  const server = new McpServer({ name: 'iroro', title: 'iroro 配色ツール', version }, { instructions: INSTRUCTIONS });

  server.registerTool(
    'generate_palette',
    {
      title: '配色を導く',
      description: [
        '好きな色 1 色から、WCAG 2.2 のコントラスト比を満たす配色を導く。',
        'ライトとダークのそれぞれに、31 の役割（background、surface、text、main、on-main、accent、success、warning、danger、info など）の色を返す。',
        'yaml と json には、設定、基準、役割ごとの色、組ごとのコントラスト比（evidence）、画面で確かめるための url が入る。css は、そのままスタイルシートに貼れるカスタムプロパティ。',
      ].join(''),
      inputSchema: z.object({
        seed: z.string().describe(SETTING_GUIDE.seed),
        accent_shift: z.literal([...ACCENT_SHIFTS]).default(DEFAULT_SETTINGS.accentShift).describe(SETTING_GUIDE.accentShift),
        level: z.enum(LEVELS).default(DEFAULT_SETTINGS.level).describe(SETTING_GUIDE.level),
        tint: z.enum(TINTS).default(DEFAULT_SETTINGS.tint).describe(SETTING_GUIDE.tint),
        format: z.enum(PALETTE_FORMATS).default(DEFAULT_FORMAT).describe('書き出す形'),
      }),
      annotations: PURE,
    },
    ({ seed, accent_shift, level, tint, format }) => {
      const reading = readSettings({ seed, accentShift: accent_shift, level, tint });
      if (!reading.ok) return failure(reading.problems.map((problem) => describeProblem(SETTING_ARGUMENTS[problem.key], problem)));
      return text(renderPalette(buildResult(reading.settings), format));
    },
  );

  server.registerTool(
    'check_contrast',
    {
      title: '2 色のコントラストを確かめる',
      description: [
        '前景と背景の 2 色のコントラスト比を求め、WCAG 2.2 の達成基準 1.4.3（文字、AA、4.5:1）、1.4.6（文字、AAA、7:1）、1.4.11（非テキスト、AA、3:1）それぞれの合否を返す。',
        'iroro が導いた配色に限らず、どんな 2 色にも使える。',
      ].join(''),
      inputSchema: z.object({
        foreground: z.string().describe(`前景（文字や線）の色。${HEX_FORM}`),
        background: z.string().describe(`背景の色。${HEX_FORM}`),
        format: z.enum(DATA_FORMATS).default(DEFAULT_FORMAT).describe('書き出す形'),
      }),
      annotations: PURE,
    },
    ({ foreground, background, format }) => {
      const reading = readPair({ fg: foreground, bg: background });
      if (!reading.ok) return failure(reading.problems.map((problem) => describeProblem(PAIR_ARGUMENTS[problem.key], problem)));
      return text(renderPairCheck(reading.check, format));
    },
  );

  return server;
}
