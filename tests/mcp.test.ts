import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { afterEach, describe, expect, it } from 'vitest';

import { readPair } from '../src/engine/contrast';
import { MOODS, MOOD_IDS, lookOf, tonedLook } from '../src/engine/mood';
import { renderMoods, renderPairCheck, renderPalette } from '../src/engine/output';
import { buildResult } from '../src/engine/result';
import { createServer } from '../src/mcp/server';

const retro = MOODS.find((mood) => mood.id === 'retro');
if (!retro) throw new Error('retro が無い');

let close: (() => Promise<void>) | undefined;

/** サーバーを同じプロセスの中で立て、クライアントをつなぐ。 */
async function connect(): Promise<Client> {
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  const server = createServer();
  const client = new Client({ name: 'iroro-test', version: '0.0.0' });
  await server.connect(serverTransport);
  await client.connect(clientTransport);
  close = async () => {
    await client.close();
    await server.close();
  };
  return client;
}

afterEach(async () => {
  await close?.();
  close = undefined;
});

type ToolResult = Awaited<ReturnType<Client['callTool']>>;

/** 道具が返した文字。 */
function textOf(result: ToolResult): string {
  const [first] = result.content;
  if (first?.type !== 'text') throw new Error('文字の結果ではない');
  return first.text;
}

describe('MCP サーバー', () => {
  it('使い方と、3 つの道具を伝える', async () => {
    const client = await connect();
    expect(client.getInstructions()).toContain('generate_palette');
    expect(client.getInstructions()).toContain('list_moods');
    const { tools } = await client.listTools();
    // generate_palette は、好きな色か雰囲気のどちらかで足りるので、引数の形としては必須を持たない
    expect(tools.map((tool) => [tool.name, tool.inputSchema.required ?? []])).toEqual([
      ['generate_palette', []],
      ['list_moods', []],
      ['check_contrast', ['foreground', 'background']],
    ]);
  });

  it('generate_palette の mood は、選べる雰囲気を引数の形で伝える', async () => {
    const client = await connect();
    const { tools } = await client.listTools();
    const properties = tools.find((tool) => tool.name === 'generate_palette')?.inputSchema.properties;
    expect(properties?.mood).toMatchObject({ enum: [...MOOD_IDS] });
  });

  it('generate_palette は、雰囲気だけで、その雰囲気の先頭の案を返す', async () => {
    const client = await connect();
    const result = await client.callTool({ name: 'generate_palette', arguments: { mood: 'retro' } });
    expect(result.isError).not.toBe(true);
    expect(textOf(result)).toBe(renderPalette(buildResult({ ...lookOf(retro.looks[0]), level: 'AA' }), 'yaml'));
  });

  it('generate_palette は、雰囲気と好きな色を受け取ると、その色を雰囲気に寄せる', async () => {
    const client = await connect();
    const result = await client.callTool({ name: 'generate_palette', arguments: { mood: 'retro', seed: '3346d3', level: 'AAA' } });
    expect(textOf(result)).toBe(renderPalette(buildResult({ ...tonedLook('#3346d3', retro), level: 'AAA' }), 'yaml'));
  });

  it('generate_palette は、好きな色も雰囲気も無ければ、誤りとして返す', async () => {
    const client = await connect();
    const result = await client.callTool({ name: 'generate_palette', arguments: {} });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('seed（好きな色）か mood（雰囲気）');
  });

  it('list_moods は、雰囲気の一覧を返す', async () => {
    const client = await connect();
    expect(textOf(await client.callTool({ name: 'list_moods', arguments: {} }))).toBe(renderMoods('yaml'));
    expect(textOf(await client.callTool({ name: 'list_moods', arguments: { format: 'json' } }))).toBe(renderMoods('json'));
  });

  it('generate_palette は、好きな色だけで、画面と同じ YAML を返す', async () => {
    const client = await connect();
    const result = await client.callTool({ name: 'generate_palette', arguments: { seed: '3346d3' } });
    expect(result.isError).not.toBe(true);
    expect(textOf(result)).toBe(renderPalette(buildResult({ seed: '#3346d3', accentShift: 180, level: 'AA', tint: 'soft' }), 'yaml'));
  });

  it('generate_palette は、設定と書き出す形を受け取る', async () => {
    const client = await connect();
    const result = await client.callTool({
      name: 'generate_palette',
      arguments: { seed: '#f0d100', accent_shift: -120, level: 'AAA', tint: 'strong', format: 'css' },
    });
    expect(textOf(result)).toBe(renderPalette(buildResult({ seed: '#f0d100', accentShift: -120, level: 'AAA', tint: 'strong' }), 'css'));
  });

  it('色として読めない seed は、別の色に置き換えず、誤りとして返す', async () => {
    const client = await connect();
    const result = await client.callTool({ name: 'generate_palette', arguments: { seed: 'yellow' } });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('seed は ');
    expect(textOf(result)).toContain('"yellow"');
  });

  it('選べない値（level など）は、誤りとして返す', async () => {
    const client = await connect();
    const result = await client.callTool({ name: 'generate_palette', arguments: { seed: '3346d3', level: 'A' } });
    expect(result.isError).toBe(true);
  });

  it('check_contrast は、2 色の比と達成基準ごとの合否を返す', async () => {
    const client = await connect();
    const pair = readPair({ fg: '#777777', bg: '#ffffff' });
    if (!pair.ok) throw new Error('読めるはずの色');
    const result = await client.callTool({ name: 'check_contrast', arguments: { foreground: '#777', background: 'fff', format: 'json' } });
    expect(textOf(result)).toBe(renderPairCheck(pair.check, 'json'));
  });

  it('check_contrast は、色として読めない値を、どちらの引数かと一緒に返す', async () => {
    const client = await connect();
    const result = await client.callTool({ name: 'check_contrast', arguments: { foreground: 'grey', background: 'fff' } });
    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('foreground は ');
  });
});
