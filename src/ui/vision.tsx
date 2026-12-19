/**
 * 色覚の見え方の模擬。配色と見本に SVG のフィルタを掛けて、色の区別がつきにくい見え方でも
 * 役割の違いが分かるかを目で確かめる（WCAG 2.2 達成基準 1.4.1「色の使用」の確認の助け。数値の合否は無い）。
 *
 * 行列は Machado, Oliveira & Fernandes (2009) "A Physiologically-based Model for Simulation of Color Vision
 * Deficiency" の Table 1、強度 1.0（2 色覚）の値。線形 RGB に掛ける。
 */
import type { ReactNode } from 'react';

export type Vision = 'common' | 'protan' | 'deutan' | 'tritan';
type Simulated = Exclude<Vision, 'common'>;

/** 色覚の型の呼び名（C型は一般色覚、P型は 1 型、D型は 2 型、T型は 3 型）。狭い画面でも 1 行に収まる長さにする。 */
export const VISION_LABELS: Record<Vision, string> = {
  common: '一般',
  protan: 'P型',
  deutan: 'D型',
  tritan: 'T型',
};
export const VISIONS = Object.keys(VISION_LABELS) as Vision[];

const MATRICES: Record<Simulated, readonly (readonly [number, number, number])[]> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

const filterId = (vision: Simulated): string => `i-vision-${vision}`;

/** feColorMatrix の values（4 行 5 列。アルファは動かさない）。 */
const matrixValues = (vision: Simulated): string =>
  [...MATRICES[vision].map((row) => [...row, 0, 0].join(' ')), '0 0 0 1 0'].join(' ');

/** フィルタの定義。ページに 1 つ置く。 */
export function VisionFilters(): ReactNode {
  return (
    <svg className="i-sr-only" aria-hidden="true" focusable="false">
      <defs>
        {(Object.keys(MATRICES) as Simulated[]).map((vision) => (
          <filter key={vision} id={filterId(vision)} colorInterpolationFilters="linearRGB">
            <feColorMatrix type="matrix" values={matrixValues(vision)} />
          </filter>
        ))}
      </defs>
    </svg>
  );
}

/** CSS の filter に渡す値。一般の見え方ではフィルタを掛けない。 */
export const visionFilter = (vision: Vision): string | undefined =>
  vision === 'common' ? undefined : `url(#${filterId(vision)})`;
