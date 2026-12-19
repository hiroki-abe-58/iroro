/**
 * コマンド iroro の入口。引数の解釈は interpret.ts に任せ、ここでは入出力だけを行う。
 */
import { serveStdio } from '@modelcontextprotocol/server/stdio';

import { createServer } from '../mcp/server';
import { interpret } from './interpret';

const action = interpret(process.argv.slice(2));

if (action.run === 'mcp') {
  // 標準入出力は MCP のやりとりに使う。つないだ側が閉じるか、止められるまで動き続ける
  const serving = serveStdio(createServer);
  process.on('SIGINT', () => void serving.close());
  process.on('SIGTERM', () => void serving.close());
} else {
  process.stdout.write(action.stdout);
  process.stderr.write(action.stderr);
  process.exitCode = action.code;
}
