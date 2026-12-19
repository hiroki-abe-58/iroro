import { useEffect, useState, type ReactNode } from 'react';

type CopyState = 'idle' | 'copied' | 'failed';

const STATE_TEXT: Record<Exclude<CopyState, 'idle'>, string> = { copied: 'コピーした', failed: 'コピーできない' };

/**
 * 色の値。押すとクリップボードに写す。配色の一覧は値が数十個並ぶので、gassan の CopyButton（当たり 44px）ではなく、
 * 値そのものを小さなボタンにしている（当たりは WCAG 2.2 達成基準 2.5.8 の 24px 以上）。
 */
export function HexButton({ role, hex }: { role: string; hex: string }): ReactNode {
  const [state, setState] = useState<CopyState>('idle');

  useEffect(() => {
    if (state === 'idle') return;
    const timer = window.setTimeout(() => setState('idle'), 1400);
    return () => window.clearTimeout(timer);
  }, [state]);

  return (
    <button
      type="button"
      className="i-hex-button"
      data-state={state}
      aria-label={`${role} の色 ${hex} をコピー`}
      onClick={() => {
        // 枠の中などで写すのを断られたら、その場で伝える（黙って何も起きない、を避ける）
        navigator.clipboard.writeText(hex).then(
          () => setState('copied'),
          () => setState('failed'),
        );
      }}
    >
      <span aria-live="polite">{state === 'idle' ? hex : STATE_TEXT[state]}</span>
    </button>
  );
}
