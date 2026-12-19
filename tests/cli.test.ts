import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';

import { version } from '../package.json';
import { interpret } from '../src/cli/interpret';
import { readPair } from '../src/engine/contrast';
import { MOODS, lookOf, tonedLook } from '../src/engine/mood';
import { renderMoods, renderPairCheck, renderPalette } from '../src/engine/output';
import { buildResult } from '../src/engine/result';

/** 書き出して終わる引数を渡し、その結果を受け取る。 */
function printed(...argv: string[]): { code: number; stdout: string; stderr: string } {
  const action = interpret(argv);
  if (action.run !== 'print') throw new Error(`書き出して終わるはずの引数: ${argv.join(' ')}`);
  return action;
}

const settingsOf = (stdout: string): unknown => (parse(stdout) as { settings: unknown }).settings;

describe('iroro generate', () => {
  it('好きな色から、画面と同じ YAML を標準出力に書き出す', () => {
    const settings = { seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' } as const;
    expect(printed('generate', '--seed', '#3346d3')).toEqual({
      run: 'print',
      code: 0,
      stdout: renderPalette(buildResult(settings), 'yaml'),
      stderr: '',
    });
  });

  it("'#' の無い色と、大文字と小文字の違いを受け付ける", () => {
    const { stdout } = printed('generate', '--seed', 'F0D100', '--level', 'aaa', '--tint', 'Strong');
    expect(parse(stdout)).toMatchObject({ seed: '#f0d100', settings: { level: 'AAA', tint: 'strong' } });
  });

  it('負の角度は、空白で区切っても = でつないでも渡せる', () => {
    const expected = { harmony: 'triadic', 'accent-hue-shift': -120, level: 'AA', tint: 'soft' };
    expect(settingsOf(printed('generate', '--seed', '3346d3', '--accent-shift', '-120').stdout)).toEqual(expected);
    expect(settingsOf(printed('generate', '--seed', '3346d3', '--accent-shift=-120').stdout)).toEqual(expected);
  });

  it('--format で、JSON と CSS を選べる', () => {
    const result = buildResult({ seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' });
    expect(printed('generate', '--seed', '3346d3', '--format', 'json').stdout).toBe(renderPalette(result, 'json'));
    expect(printed('generate', '--seed', '3346d3', '-f', 'css').stdout).toBe(renderPalette(result, 'css'));
  });

  it('読めない値は、既定に置き換えず、すべてまとめて知らせて終了コード 2 で終わる', () => {
    const { code, stdout, stderr } = printed('generate', '--seed', 'blue', '--level', 'A', '--format', 'xml');
    expect(code).toBe(2);
    expect(stdout).toBe('');
    expect(stderr).toContain('--seed は ');
    expect(stderr).toContain('--level は AA, AAA のどれか。受け取った値は "A"');
    expect(stderr).toContain('--format は yaml, json, css のどれか。受け取った値は "xml"');
  });

  it('--seed も --mood も無ければ、例を添えて知らせる', () => {
    const { code, stderr } = printed('generate');
    expect(code).toBe(2);
    expect(stderr).toContain('--seed（好きな色）か --mood（雰囲気）が要る');
    expect(stderr).toContain('iroro generate --seed 3346d3');
  });
});

describe('iroro generate --mood', () => {
  const retro = MOODS.find((mood) => mood.id === 'retro');
  if (!retro) throw new Error('retro が無い');

  it('雰囲気だけなら、その雰囲気の先頭の案で導く。日本語の名前でもよい', () => {
    const expected = renderPalette(buildResult({ ...lookOf(retro.looks[0]), level: 'AA' }), 'yaml');
    expect(printed('generate', '--mood', 'retro')).toEqual({ run: 'print', code: 0, stdout: expected, stderr: '' });
    expect(printed('generate', '--mood', 'レトロ').stdout).toBe(expected);
  });

  it('好きな色も渡すと、その色をその雰囲気に寄せる', () => {
    const { seed, accentShift, tint } = tonedLook('#3346d3', retro);
    expect(parse(printed('generate', '--mood', 'retro', '--seed', '3346d3').stdout)).toMatchObject({
      seed,
      settings: { 'accent-hue-shift': accentShift, tint },
    });
  });

  it('アクセント・色づけ・適合レベルは、雰囲気と一緒に渡せる', () => {
    const { stdout } = printed('generate', '--mood', 'retro', '--accent-shift', '-30', '--tint', 'neutral', '--level', 'AAA');
    expect(parse(stdout)).toMatchObject({
      seed: retro.looks[0].seed,
      settings: { 'accent-hue-shift': -30, level: 'AAA', tint: 'neutral' },
    });
  });

  it('読めない雰囲気は、選べる名前と一緒に知らせる', () => {
    const { code, stdout, stderr } = printed('generate', '--mood', 'かわいい');
    expect(code).toBe(2);
    expect(stdout).toBe('');
    expect(stderr).toContain('--mood は modern, chic, ');
    expect(stderr).toContain('受け取った値は "かわいい"');
  });
});

describe('iroro moods', () => {
  it('雰囲気の一覧を書き出す', () => {
    expect(printed('moods')).toEqual({ run: 'print', code: 0, stdout: renderMoods('yaml'), stderr: '' });
    expect(printed('moods', '--format', 'json').stdout).toBe(renderMoods('json'));
  });

  it('一覧をすべて出すだけなので、ほかの値やオプションは取らない', () => {
    expect(printed('moods', 'retro')).toMatchObject({ code: 2, stdout: '' });
    expect(printed('moods', '--seed', '3346d3').stderr).toContain('moods は --seed を取らない');
    expect(printed('moods', '--format', 'css').stderr).toContain('--format は yaml, json のどれか');
  });
});

describe('iroro check', () => {
  it('2 色のコントラスト比と、達成基準ごとの合否を書き出す', () => {
    const pair = readPair({ fg: '#ffffff', bg: '#3346d3' });
    if (!pair.ok) throw new Error('読めるはずの色');
    expect(printed('check', 'ffffff', '3346d3')).toMatchObject({ code: 0, stdout: renderPairCheck(pair.check, 'yaml'), stderr: '' });
    expect(printed('check', 'ffffff', '3346d3', '--format', 'json').stdout).toBe(renderPairCheck(pair.check, 'json'));
  });

  it('色が 2 つでなければ、例を添えて知らせる', () => {
    expect(printed('check', 'ffffff')).toMatchObject({ code: 2, stdout: '' });
    expect(printed('check', 'fff', '000', '333').stderr).toContain('iroro check ffffff 3346d3');
  });

  it('色として読めない値と、check に無い形式やオプションを知らせる', () => {
    expect(printed('check', 'white', '000').stderr).toContain('<前景> は ');
    expect(printed('check', 'fff', '000', '--format', 'css').stderr).toContain('--format は yaml, json のどれか');
    expect(printed('check', 'fff', '000', '--level', 'AA').stderr).toContain('check は --level を取らない');
    expect(printed('check', 'fff', '000', '--mood', 'retro').stderr).toContain('check は --mood を取らない');
  });
});

describe('iroro', () => {
  it('引数が無いときと --help では、使い方を出す', () => {
    for (const argv of [[], ['--help'], ['-h'], ['help']]) {
      const { code, stdout } = printed(...argv);
      expect(code).toBe(0);
      expect(stdout).toContain('iroro generate --seed <色>');
      expect(stdout).toContain('iroro generate --mood <雰囲気>');
      expect(stdout).toContain('iroro moods');
      expect(stdout).toContain('iroro check <前景> <背景>');
      expect(stdout).toContain('iroro mcp');
    }
  });

  it('--version は、package.json の版を出す', () => {
    expect(printed('--version')).toMatchObject({ code: 0, stdout: `${version}\n` });
  });

  it('mcp は、MCP サーバーとして動き続ける', () => {
    expect(interpret(['mcp'])).toEqual({ run: 'mcp' });
  });

  it('知らないコマンドとオプションは、終了コード 2 で知らせる', () => {
    expect(printed('paint')).toMatchObject({ code: 2, stdout: '' });
    expect(printed('paint').stderr).toContain("'paint' というコマンドは無い");
    expect(printed('generate', '--seed', '000', '--bogus')).toMatchObject({ code: 2, stdout: '' });
  });
});
