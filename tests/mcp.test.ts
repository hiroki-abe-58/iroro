import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { afterEach, describe, expect, it } from 'vitest';

import { readPair } from '../src/engine/contrast';
import { renderPairCheck, renderPalette } from '../src/engine/output';
import { buildResult } from '../src/engine/result';
import { createServer } from '../src/mcp/server';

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
  it('使い方と、2 つの道具を伝える', async () => {
    const client = await connect();
    expect(client.getInstructions()).toContain('generate_palette');
    const { tools } = await client.listTools();
    expect(tools.map((tool) => [tool.name, tool.inputSchema.required])).toEqual([
      ['generate_palette', ['seed']],
      ['check_contrast', ['foreground', 'background']],
    ]);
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
