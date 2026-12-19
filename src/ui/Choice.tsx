import { Segmented } from '@genelab/gassan';
import type { ReactNode } from 'react';

interface ChoiceProps<T extends string> {
  /** 何を選ぶのか。見出しにも、読み上げる名前にもなる */
  legend: string;
  values: readonly T[];
  labels: Record<T, string>;
  value: T;
  onValueChange: (value: T) => void;
}

/** 数個の選択肢から 1 つ選ぶ（見出しつきの Segmented）。値の型を保つ。 */
export function Choice<T extends string>({ legend, values, labels, value, onValueChange }: ChoiceProps<T>): ReactNode {
  return (
    <fieldset className="i-group">
      <legend>{legend}</legend>
      <Segmented
        aria-label={legend}
        options={values.map((item) => ({ value: item, label: labels[item] }))}
        value={value}
        onValueChange={(next) => {
          const found = values.find((item) => item === next);
          if (found) onValueChange(found);
        }}
      />
    </fieldset>
  );
}
