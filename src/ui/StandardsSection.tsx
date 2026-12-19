import type { ReactNode } from 'react';

import { NON_TEXT_MIN, TEXT_MIN } from '../engine/palette';

const WCAG = 'https://www.w3.org/TR/WCAG22/';

interface Criterion {
  id: string;
  name: string;
  level: string;
  rule: string;
  anchor: string;
}

const CRITERIA: readonly Criterion[] = [
  {
    id: '1.4.3',
    name: 'コントラスト（最低限）',
    level: 'AA',
    rule: `文字と背景のコントラスト比は ${String(TEXT_MIN.AA)}:1 以上。`,
    anchor: 'contrast-minimum',
  },
  {
    id: '1.4.6',
    name: 'コントラスト（高度）',
    level: 'AAA',
    rule: `文字と背景のコントラスト比は ${String(TEXT_MIN.AAA)}:1 以上。`,
    anchor: 'contrast-enhanced',
  },
  {
    id: '1.4.11',
    name: '非テキストのコントラスト',
    level: 'AA',
    rule: `部品を見分けるのに要る線や印は、隣り合う色に対して ${String(NON_TEXT_MIN)}:1 以上。`,
    anchor: 'non-text-contrast',
  },
];

export function StandardsSection(): ReactNode {
  return (
    <>
      <ul className="i-criteria">
        {CRITERIA.map((criterion) => (
          <li key={criterion.id} className="i-criterion-card">
            <p className="i-criterion-id">
              達成基準 {criterion.id}
              <span className="i-level">レベル {criterion.level}</span>
            </p>
            <h3>
              <a href={`${WCAG}#${criterion.anchor}`}>{criterion.name}</a>
            </h3>
            <p>{criterion.rule}</p>
          </li>
        ))}
      </ul>
      <ul className="i-facts">
        <li>
          基準は <a href={WCAG}>WCAG 2.2</a>（W3C 勧告。ISO/IEC 40500:2025 としても承認されている）。コントラスト比は、その定義のとおり
          2 色の<a href={`${WCAG}#dfn-relative-luminance`}>相対輝度</a>から (L1 + 0.05) / (L2 + 0.05) で求める。
        </li>
        <li>
          日本の JIS X 8341-3:2016 は WCAG 2.0（ISO/IEC 40500:2012）の一致規格で、1.4.3 と 1.4.6 の値は同じ。1.4.11 は WCAG 2.1
          で加わった。
        </li>
        <li>
          大きな文字に認められる緩和（AA は 3:1、AAA は 4.5:1）は使わない。どの大きさの文字にも使える色だけを適合とする。
        </li>
        <li>
          色は OKLCH（知覚的に均一な色空間）で、色相と彩度を保ったまま明度だけを動かして導く。基準にちょうど張り付かせず、0.1
          の余裕を取る。
        </li>
        <li>
          APCA の Lc は、WCAG 3 の初期の草案で検討された知覚コントラストの値。規格ではないので合否には使わず、参考として添える。
        </li>
      </ul>
    </>
  );
}
