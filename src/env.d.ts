/// <reference types="vite/client" />

/**
 * Claude のアーティファクトとして開かれたときだけ在る。新しい版が公開されるとページが読み直されるので、
 * その前後で画面の状態（選んだ色と設定）を受け渡す。GitHub Pages では undefined。
 */
interface ClaudeHot {
  /** 読み直す直前に呼ばれ、返した値が次の起動に渡る。 */
  snapshot?: (get: () => unknown) => void;
  /** 受け渡された値を持って起動する。 */
  ready?: (start: (data: unknown) => void) => void;
  data?: unknown;
}

interface Window {
  claude?: { hot?: ClaudeHot };
}
