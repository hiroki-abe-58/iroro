import { useId, type ReactNode } from 'react';

import { Group } from './Group';

export interface SwatchOption {
  value: string;
  /** 見本の色（'#rrggbb'） */
  color: string;
  /** 名前。layout が 'dots' のときは読み上げとツールチップにだけ出す */
  label: string;
  /** 名前の下に添える補足（用語や角度など） */
  note?: string;
}

interface SwatchRadioProps {
  /** 何を選ぶのか（グループの名前） */
  legend: string;
  hint?: ReactNode;
  options: readonly SwatchOption[];
  /** 選んでいる value。どれでもなければ null */
  value: string | null;
  onValueChange: (value: string) => void;
  /** dots は色の点だけを並べる。rows は点と名前を 2 列に、chips は点と名前を錠剤形にして折り返しながら並べる */
  layout: 'dots' | 'rows' | 'chips';
}

/** 色の見本から 1 つ選ぶ。中身はネイティブのラジオ（←→ で選べる）。 */
export function SwatchRadio({ legend, hint, options, value, onValueChange, layout }: SwatchRadioProps): ReactNode {
  const name = useId();
  const named = layout !== 'dots';
  return (
    <Group legend={legend} hint={hint}>
      <div className="i-swatches" data-layout={layout}>
        {options.map((option) => (
          <label key={option.value} className="i-swatch-option" title={named ? undefined : option.label}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              aria-label={named ? undefined : option.label}
              onChange={() => onValueChange(option.value)}
            />
            <span className="i-dot" style={{ background: option.color }} aria-hidden="true" />
            {named ? (
              <span className="i-swatch-text">
                {option.label}
                {option.note ? <span className="i-swatch-note">{option.note}</span> : null}
              </span>
            ) : null}
          </label>
        ))}
      </div>
    </Group>
  );
}
