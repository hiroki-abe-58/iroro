import { Button, CodeBlock } from '@genelab/gassan';
import type { ReactNode } from 'react';

const FILE_NAME = 'iroro.yaml';

/**
 * ページが始めるダウンロードは、枠（iframe）の中では止められる。Claude のアーティファクトは枠の中で動くので、
 * そこでは保存のボタンを出さず、コードの「コピー」だけにする。
 */
const canDownload = window.self === window.top;

function download(text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/yaml' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  URL.revokeObjectURL(url);
}

export function ExportSection({ yaml }: { yaml: string }): ReactNode {
  return (
    <div className="i-export">
      <CodeBlock code={yaml} language="yaml" title={FILE_NAME} textLang="ja" className="i-yaml" />
      {canDownload ? (
        <div className="i-export-actions">
          <Button variant="primary" onClick={() => download(yaml)}>
            {FILE_NAME} を保存
          </Button>
        </div>
      ) : null}
    </div>
  );
}
