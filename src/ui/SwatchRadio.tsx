import { useId, type ReactNode } from 'react';

export interface SwatchOption {
  value: string;
  /** 見本の色（'#rrggbb'） */
  color: string;
  /** 名前。layout が 'dots' のときは読み上げとツールチップにだけ出す */
  label: string;
  /** 名前の後ろに添える補足（角度など） */
  note?: string;
}

interface SwatchRadioProps {
  /** 何を選ぶのか（グループの名前） */
  legend: string;
  options: readonly SwatchOption[];
  /** 選んでいる value。どれでもなければ null */
  value: string | null;
  onValueChange: (value: string) => void;
  /** dots は色の点だけを並べる。rows は点と名前を並べる */
  layout: 'dots' | 'rows';
}

/** 色の見本から 1 つ選ぶ。中身はネイティブのラジオ（←→ で選べる）。 */
export function SwatchRadio({ legend, options, value, onValueChange, layout }: SwatchRadioProps): ReactNode {
  const name = useId();
  return (
    <fieldset className="i-group">
      <legend>{legend}</legend>
      <div className="i-swatches" data-layout={layout}>
        {options.map((option) => (
          <label key={option.value} className="i-swatch-option" title={layout === 'dots' ? option.label : undefined}>
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={option.value === value}
              aria-label={layout === 'dots' ? option.label : undefined}
              onChange={() => onValueChange(option.value)}
            />
            <span className="i-dot" style={{ background: option.color }} aria-hidden="true" />
            {layout === 'rows' ? (
              <span className="i-swatch-text">
                {option.label}
                {option.note ? <span className="i-swatch-note">{option.note}</span> : null}
              </span>
            ) : null}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
