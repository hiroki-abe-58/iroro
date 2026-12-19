import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import './layers.css';
import '@genelab/gassan/styles.css';
import './app.css';
import { App } from './App';
import { initialSettings } from './state/settings';

const container = document.getElementById('root');
if (!container) throw new Error('#root が無い');
const root = createRoot(container);

function start(handedOver: unknown): void {
  root.render(
    <StrictMode>
      <App initial={initialSettings(handedOver)} />
    </StrictMode>,
  );
}

// Claude のアーティファクトでは、前の版の画面から受け渡された設定を持って起動する。それ以外ではすぐ起動する
const hot = window.claude?.hot;
if (hot?.ready) hot.ready(start);
else start(hot?.data);
