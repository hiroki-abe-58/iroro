import { useId, type ReactNode } from 'react';

interface GroupProps {
  /** 何を選ぶのか（グループの名前） */
  legend: string;
  /** その選択が何を変えるのかの一言。用語を知らない人が、ここを読めば選べるように書く */
  hint?: ReactNode;
  children: ReactNode;
}

/** 設定のひとまとまり。名前と一言の説明の下に、選ぶための部品を置く。 */
export function Group({ legend, hint, children }: GroupProps): ReactNode {
  const hintId = useId();
  return (
    <fieldset className="i-group" aria-describedby={hint ? hintId : undefined}>
      <legend>{legend}</legend>
      {hint ? (
        <p className="i-hint" id={hintId}>
          {hint}
        </p>
      ) : null}
      {children}
    </fieldset>
  );
}
