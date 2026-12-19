import { FileDrop } from '@genelab/gassan';
import { useRef, useState, type ReactNode } from 'react';

import { prominentColors } from '../engine/image';
import { Group } from './Group';
import { readPixels } from './pixels';
import { SwatchRadio } from './SwatchRadio';

/** 画像を読んだ結果。拾えた色か、読めなかった理由。 */
type Outcome = { colors: readonly string[] } | { problem: string };

const UNREADABLE = 'この画像は読めなかった。別の画像で試してほしい。';
const NOT_IMAGE = '画像ではないファイルは読めない。';
const NO_COLOR = 'この画像からは色を拾えなかった（すべて透明など）。';

interface ImageColorsProps {
  /** いま選んでいる色 */
  seed: string;
  onPick: (seed: string) => void;
}

/**
 * 写真やロゴから、好きな色を拾う。画像を選ぶと、いちばん目立つ色がそのまま入り、ほかの候補にも替えられる。
 */
export function ImageColors({ seed, onPick }: ImageColorsProps): ReactNode {
  const [files, setFiles] = useState<File[]>([]);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // 読み込みは後から終わる。続けて別の画像を選んだときに、前の画像の結果で上書きしないための番号
  const latest = useRef(0);

  const read = (next: File[]): void => {
    setFiles(next);
    latest.current += 1;
    const ticket = latest.current;
    const [file] = next;
    if (!file) {
      setOutcome(null);
      return;
    }
    readPixels(file).then(
      (pixels) => {
        if (ticket !== latest.current) return;
        const colors = prominentColors(pixels);
        const [first] = colors;
        setOutcome(first ? { colors } : { problem: NO_COLOR });
        if (first) onPick(first);
      },
      () => {
        if (ticket === latest.current) setOutcome({ problem: UNREADABLE });
      },
    );
  };

  return (
    <>
      <Group legend="画像から色を拾う" hint="写真やロゴを選ぶと、目立つ色を取り出す。画像はこのブラウザの中で読むだけで、どこにも送らない。">
        <FileDrop
          aria-label="色を拾う画像"
          accept="image/*"
          value={files}
          onValueChange={read}
          onReject={() => setOutcome({ problem: NOT_IMAGE })}
        />
        <p className="i-hint" role="status">
          {outcome && 'problem' in outcome ? outcome.problem : null}
        </p>
      </Group>
      {outcome && 'colors' in outcome ? (
        <SwatchRadio
          legend="画像から拾った色"
          layout="dots"
          options={outcome.colors.map((color) => ({ value: color, color, label: color }))}
          value={outcome.colors.includes(seed) ? seed : null}
          onValueChange={onPick}
        />
      ) : null}
    </>
  );
}
