/**
 * MCP サーバー。配色を導く道具、雰囲気の一覧を見る道具、2 色を照らす道具を、AI のエージェントに渡す。
 * 計算は画面や CLI と同じもの（src/engine）を使う。
 */
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';

import { version } from '../../package.json';
import { HEX_FORM } from '../engine/color';
import { readPair, type PairProblem } from '../engine/contrast';
import { describeProblem } from '../engine/input';
import { MOODS, MOOD_IDS } from '../engine/mood';
import { DATA_FORMATS, DEFAULT_FORMAT, PALETTE_FORMATS, renderMoods, renderPairCheck, renderPalette } from '../engine/output';
import { LEVELS, TINTS } from '../engine/palette';
import { readRequest, type RequestProblem } from '../engine/request';
import { buildResult } from '../engine/result';
import { ACCENT_SHIFTS, DEFAULT_SETTINGS, SETTING_GUIDE } from '../engine/settings';

const MOOD_NAMES = MOODS.map((mood) => mood.name).join('、');

/** サーバーにつないだ AI に、最初に伝える使い方。 */
const INSTRUCTIONS = [
  'iroro は、好きな色 1 色から、WCAG 2.2 のコントラスト比を満たす配色（ライトとダーク）を導く。',
  '配色が要るときは generate_palette を使う。返ってきた色は、役割の組（text を surface の上に、on-main を main の上に、など）のまま使う。組を変えたら、check_contrast で確かめ直す。',
  '色が決まっていなくて、雰囲気の言葉（「レトロな感じ」「かわいく」「高級感のある」など）で頼まれたら、list_moods で雰囲気の一覧を見て、近いものを generate_palette の mood に渡す。',
  '返ってきた url を人に見せると、その配色を画面で確かめてもらえる。',
  '手元にある 2 色が読めるかどうかは、check_contrast で確かめる。',
].join('\n');

/** 引数としての呼び名。 */
const REQUEST_ARGUMENTS: { readonly [K in RequestProblem['key']]: string } = {
  seed: 'seed',
  mood: 'mood',
  accentShift: 'accent_shift',
  level: 'level',
  tint: 'tint',
};
const PAIR_ARGUMENTS: { readonly [K in PairProblem['key']]: string } = { fg: 'foreground', bg: 'background' };

/** 雰囲気を渡すと雰囲気が決める項目の、既定の説明。引数の既定値にはしない（既定値で埋めると、雰囲気の値を上書きしてしまう）。 */
const moodDecides = (fallback: string | number): string => `（既定 ${String(fallback)}。mood を渡したときは、雰囲気が決める）`;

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
        '好きな色 1 色か、雰囲気の言葉から、WCAG 2.2 のコントラスト比を満たす配色を導く。seed（好きな色）か mood（雰囲気）のどちらかは要る。',
        'ライトとダークのそれぞれに、31 の役割（background、surface、text、main、on-main、accent、success、warning、danger、info など）の色を返す。',
        'yaml と json には、設定、基準、役割ごとの色、組ごとのコントラスト比（evidence）、画面で確かめるための url が入る。css は、そのままスタイルシートに貼れるカスタムプロパティ。',
      ].join(''),
      inputSchema: z.object({
        seed: z.string().optional().describe(SETTING_GUIDE.seed),
        mood: z
          .enum(MOOD_IDS)
          .optional()
          .describe(
            '雰囲気。色が決まっていないときに渡すと、その雰囲気の代表の案で導く。seed も渡すと、その色の色相を保ったまま、その雰囲気に寄せる。それぞれの意味と、ほかの案は list_moods で見られる',
          ),
        accent_shift: z
          .literal([...ACCENT_SHIFTS])
          .optional()
          .describe(`${SETTING_GUIDE.accentShift}${moodDecides(DEFAULT_SETTINGS.accentShift)}`),
        level: z.enum(LEVELS).default(DEFAULT_SETTINGS.level).describe(SETTING_GUIDE.level),
        tint: z.enum(TINTS).optional().describe(`${SETTING_GUIDE.tint}${moodDecides(DEFAULT_SETTINGS.tint)}`),
        format: z.enum(PALETTE_FORMATS).default(DEFAULT_FORMAT).describe('書き出す形'),
      }),
      annotations: PURE,
    },
    ({ seed, mood, accent_shift, level, tint, format }) => {
      if (seed === undefined && mood === undefined) return failure(['seed（好きな色）か mood（雰囲気）のどちらかが要る']);
      const reading = readRequest({ seed, mood, accentShift: accent_shift, level, tint });
      if (!reading.ok) return failure(reading.problems.map((problem) => describeProblem(REQUEST_ARGUMENTS[problem.key], problem)));
      return text(renderPalette(buildResult(reading.settings), format));
    },
  );

  server.registerTool(
    'list_moods',
    {
      title: '雰囲気の一覧を見る',
      description: [
        `雰囲気の言葉（${MOOD_NAMES}）の一覧を返す。雰囲気ごとに、どんな配色かの一言、近い言葉（keywords）、出来合いの配色の案（looks）が入る。`,
        '色が決まっていない人から、雰囲気や印象の言葉で配色を頼まれたときに、近い雰囲気を選ぶのに使う。',
      ].join(''),
      inputSchema: z.object({
        format: z.enum(DATA_FORMATS).default(DEFAULT_FORMAT).describe('書き出す形'),
      }),
      annotations: PURE,
    },
    ({ format }) => text(renderMoods(format)),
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
