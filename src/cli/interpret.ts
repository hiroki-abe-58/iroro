/**
 * コマンドラインの引数を読み、何をするかを決める。
 * 入出力はしない（main.ts が行う）ので、引数を渡すだけでそのまま確かめられる。
 */
import { parseArgs } from 'node:util';

import { version } from '../../package.json';
import { HEX_FORM } from '../engine/color';
import { readPair, type PairProblem } from '../engine/contrast';
import { choicesText, describeProblem, pickOne, type Problem } from '../engine/input';
import { DATA_FORMATS, DEFAULT_FORMAT, PALETTE_FORMATS, renderPairCheck, renderPalette } from '../engine/output';
import type { Settings } from '../engine/palette';
import { buildResult } from '../engine/result';
import { DEFAULT_SETTINGS, SETTING_GUIDE, readSettings } from '../engine/settings';

/** 0 は成功、2 は使い方の誤り（引数が読めない）。 */
type ExitCode = 0 | 2;

export type Action =
  /** 書き出して終わる */
  | { run: 'print'; code: ExitCode; stdout: string; stderr: string }
  /** MCP サーバーとして動き続ける */
  | { run: 'mcp' };

const OPTIONS = {
  seed: { type: 'string' },
  'accent-shift': { type: 'string' },
  level: { type: 'string' },
  tint: { type: 'string' },
  format: { type: 'string', short: 'f' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
} as const;

type Values = ReturnType<typeof parse>['values'];

/** 設定の項目と、そのオプションの名前。 */
const SETTING_OPTIONS = {
  seed: 'seed',
  accentShift: 'accent-shift',
  level: 'level',
  tint: 'tint',
} as const satisfies { readonly [K in keyof Settings]: keyof typeof OPTIONS };

/** 2 色の、使い方の説明での呼び名。 */
const PAIR_NAMES: { readonly [K in PairProblem['key']]: string } = { fg: '<前景>', bg: '<背景>' };

const flag = (name: string): string => `--${name}`;

const HELP = `iroro ${version}
好きな色 1 色から、WCAG 2.2 のコントラスト比を満たす配色を導く。

使い方
  iroro generate --seed <色> [オプション]   配色を導いて書き出す
  iroro check <前景> <背景> [オプション]    2 色のコントラスト比を、WCAG 2.2 の達成基準に照らす
  iroro mcp                                 MCP サーバーとして起動する（stdio）

<色>・<前景>・<背景> は、${HEX_FORM}。

generate のオプション
  --seed <色>          好きな色（必須）
  --accent-shift <度>  ${SETTING_GUIDE.accentShift}（既定 ${String(DEFAULT_SETTINGS.accentShift)}）
  --level <レベル>     ${SETTING_GUIDE.level}（既定 ${DEFAULT_SETTINGS.level}）
  --tint <色づけ>      ${SETTING_GUIDE.tint}（既定 ${DEFAULT_SETTINGS.tint}）
  -f, --format <形>    ${choicesText(PALETTE_FORMATS)}（既定 ${DEFAULT_FORMAT}）。css は、そのまま貼れるカスタムプロパティ

check のオプション
  -f, --format <形>    ${choicesText(DATA_FORMATS)}（既定 ${DEFAULT_FORMAT}）

共通
  -h, --help           この説明を出す
  -v, --version        版を出す

例
  iroro generate --seed 3346d3
  iroro generate --seed f0d100 --accent-shift -120 --level AAA --tint strong
  iroro generate --seed 3346d3 --format css > palette.css
  iroro check ffffff 3346d3 --format json

色に '#' を付けるときは、シェルがコメントとして読まないように引用符で包む（--seed "#3346d3"）。
書き出しは標準出力に、誤りの説明は標準エラー出力に出す。引数が読めなければ、終了コード 2 で終わる。
`;

const print = (stdout: string): Action => ({ run: 'print', code: 0, stdout, stderr: '' });

const misuse = (lines: readonly string[]): Action => ({
  run: 'print',
  code: 2,
  stdout: '',
  stderr: [...lines.map((line) => `iroro: ${line}`), '使い方は iroro --help で見られる。', ''].join('\n'),
});

/**
 * '--accent-shift -30' を '--accent-shift=-30' にまとめる。
 * parseArgs は '-' で始まる値を別のオプションとして読むので、負の角度をそのまま渡せるようにする。
 */
const joinNegativeShift = (argv: readonly string[]): string[] =>
  argv.reduce<string[]>((joined, arg) => {
    const previous = joined.at(-1);
    if (previous === flag(SETTING_OPTIONS.accentShift) && /^-\d/.test(arg)) joined[joined.length - 1] = `${previous}=${arg}`;
    else joined.push(arg);
    return joined;
  }, []);

const parse = (argv: readonly string[]) => parseArgs({ args: joinNegativeShift(argv), options: OPTIONS, allowPositionals: true });

/** --format を読む（無ければ既定の形）。読めなければ、何であるべきかを返す。 */
function readFormat<T extends string>(raw: string | undefined, formats: readonly T[]): { format: T } | { problem: Problem } {
  const format = pickOne(formats)(raw ?? DEFAULT_FORMAT);
  return format === undefined ? { problem: { expected: choicesText(formats), received: raw } } : { format };
}

function generate(values: Values, positionals: readonly string[]): Action {
  if (positionals.length > 0) return misuse([`generate は、オプションの付かない値を取らない（受け取った値: ${positionals.join(' ')}）`]);
  if (values.seed === undefined) return misuse(['generate には --seed（好きな色）が要る。例: iroro generate --seed 3346d3']);

  const settings = readSettings({
    seed: values.seed,
    accentShift: values[SETTING_OPTIONS.accentShift],
    level: values.level,
    tint: values.tint,
  });
  const format = readFormat(values.format, PALETTE_FORMATS);
  const problems = [
    ...(settings.ok ? [] : settings.problems.map((problem) => describeProblem(flag(SETTING_OPTIONS[problem.key]), problem))),
    ...('problem' in format ? [describeProblem(flag('format'), format.problem)] : []),
  ];
  if (!settings.ok || 'problem' in format) return misuse(problems);
  return print(renderPalette(buildResult(settings.settings), format.format));
}

function check(values: Values, positionals: readonly string[]): Action {
  const stray = Object.values(SETTING_OPTIONS).filter((name) => values[name] !== undefined);
  if (stray.length > 0) return misuse([`check は ${stray.map(flag).join('、')} を取らない`]);
  const [fg, bg, ...extra] = positionals;
  if (fg === undefined || bg === undefined || extra.length > 0) {
    return misuse(['check には、前景と背景の 2 色が要る。例: iroro check ffffff 3346d3']);
  }

  const pair = readPair({ fg, bg });
  const format = readFormat(values.format, DATA_FORMATS);
  const problems = [
    ...(pair.ok ? [] : pair.problems.map((problem) => describeProblem(PAIR_NAMES[problem.key], problem))),
    ...('problem' in format ? [describeProblem(flag('format'), format.problem)] : []),
  ];
  if (!pair.ok || 'problem' in format) return misuse(problems);
  return print(renderPairCheck(pair.check, format.format));
}

/** argv は、コマンドの名前から後ろ（process.argv.slice(2)）。 */
export function interpret(argv: readonly string[]): Action {
  let parsed: ReturnType<typeof parse>;
  try {
    parsed = parse(argv);
  } catch (error) {
    // parseArgs は、知らないオプションや値の欠けたオプションを例外で知らせる
    return misuse([error instanceof Error ? error.message : String(error)]);
  }
  const { values, positionals } = parsed;
  const [command, ...rest] = positionals;

  if (values.version) return print(`${version}\n`);
  if (values.help || command === undefined || command === 'help') return print(HELP);

  switch (command) {
    case 'generate':
      return generate(values, rest);
    case 'check':
      return check(values, rest);
    case 'mcp':
      return { run: 'mcp' };
    default:
      return misuse([`'${command}' というコマンドは無い（${choicesText(['generate', 'check', 'mcp'])}）`]);
  }
}
