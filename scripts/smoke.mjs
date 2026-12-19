/**
 * ビルドした dist-cli/iroro.js を、配るときと同じ形（node で実行する 1 ファイル）で動かして確かめる。
 *
 * 単体テスト（tests/）はソースを見ている。依存をまとめた 1 ファイルが本当に起動し、
 * MCP のクライアントと stdio でやりとりできることは、ここで確かめる。先に npm run build:cli が要る。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const cli = fileURLToPath(new URL('../dist-cli/iroro.js', import.meta.url));
const run = (...args) => execFileSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

// CLI
assert.match(run('generate', '--seed', '3346d3'), /^seed: "#3346d3"$/m);
assert.match(run('generate', '--seed', '3346d3', '--format', 'css'), /^ {2}--color-main: #3346d3;$/m);
assert.equal(JSON.parse(run('check', 'ffffff', '3346d3', '--format', 'json')).ratio, 7.1);

// MCP（stdio）
const client = new Client({ name: 'iroro-smoke', version: '0.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [cli, 'mcp'] }));
try {
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name).sort(), ['check_contrast', 'generate_palette']);

  const palette = await client.callTool({ name: 'generate_palette', arguments: { seed: '#f0d100', level: 'AAA' } });
  assert.notEqual(palette.isError, true);
  assert.match(palette.content[0].text, /^seed: "#f0d100"$/m);

  const refused = await client.callTool({ name: 'generate_palette', arguments: { seed: 'yellow' } });
  assert.equal(refused.isError, true);
} finally {
  await client.close();
}

process.stdout.write('smoke: ok（CLI と MCP サーバーが、ビルドした 1 ファイルで動いた）\n');
