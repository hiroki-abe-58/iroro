import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { defineConfig, type Plugin } from 'vite';

/** モジュールの id から、それが属するパッケージのフォルダ（…/node_modules/<名前>）を取り出す。依存でなければ null。 */
function packageRoot(id: string): string | null {
  const path = id.replace(/^\0/, '').replace(/\?.*$/, '');
  return /^(.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/]+)[\\/]/.exec(path)?.[1] ?? null;
}

interface PackageInfo {
  name: string;
  version: string;
  license: string;
  text: string;
}

function readPackage(root: string): PackageInfo {
  const manifest: unknown = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const field = (key: string): string => {
    const value = typeof manifest === 'object' && manifest !== null ? (manifest as Record<string, unknown>)[key] : undefined;
    return typeof value === 'string' ? value : '';
  };
  const file = readdirSync(root).find((name) => /^licen[cs]e(\.[a-z]+)?$/i.test(name));
  // ライセンス文を添えられない依存を、気づかないまま配らない
  if (!file) throw new Error(`${field('name')} にライセンスのファイルが無い。まとめて配る前に、条件を確かめること。`);
  return { name: field('name'), version: field('version'), license: field('license'), text: readFileSync(join(root, file), 'utf8').trim() };
}

/**
 * まとめた依存のライセンス文を、1 つのファイルにして添える。
 * MIT や Apache-2.0 は、写しを配るときに著作権の表示と許諾の文を付けることを求める。
 * 実際にまとめられたモジュールから拾うので、依存が変わっても書き直さなくてよい。
 */
function thirdPartyLicenses(fileName: string): Plugin {
  return {
    name: 'iroro:third-party-licenses',
    generateBundle(_options, bundle) {
      const roots = new Set<string>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const [id, module] of Object.entries(chunk.modules)) {
          const root = module.renderedLength > 0 ? packageRoot(id) : null;
          if (root) roots.add(root);
        }
      }
      const packages = [...roots].map(readPackage).sort((a, b) => a.name.localeCompare(b.name));
      const source = [
        'iroro.js には、次のパッケージのコードが含まれている。それぞれのライセンスを、以下に載せる。',
        ...packages.map(({ name, version, license, text }) => `${'-'.repeat(72)}\n${name}@${version}（${license}）\n\n${text}`),
        '',
      ].join('\n\n');
      this.emitFile({ type: 'asset', fileName, source });
    },
  };
}

/**
 * コマンド iroro（CLI と MCP サーバー）のビルド。
 *
 * 依存（MCP の SDK と zod）も含めて 1 つのファイルにまとめる。npm で配るものに依存を持たせないためで、
 * `npx @genelab/iroro` の初回でも、ほかのパッケージを取りにいかずにすぐ起動する。
 */
export default defineConfig({
  plugins: [thirdPartyLicenses('THIRD-PARTY-LICENSES.txt')],
  build: {
    ssr: 'src/cli/main.ts',
    outDir: 'dist-cli',
    emptyOutDir: true,
    // public/ は画面のためのもの（favicon や llms.txt）なので、こちらには写さない
    copyPublicDir: false,
    target: 'node20',
    rollupOptions: {
      output: {
        entryFileNames: 'iroro.js',
        // npm が bin として入れたときに、node で実行されるようにする
        banner: '#!/usr/bin/env node',
      },
    },
  },
  ssr: {
    // 依存を外に残さず、すべてまとめる
    noExternal: true,
  },
});
