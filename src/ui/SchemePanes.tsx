import type { ReactNode } from 'react';

import { SCHEMES, type Palette, type Scheme, type SchemeColors } from '../engine/palette';
import { SCHEME_LABELS } from './labels';
import { themeStyle } from './theme';

interface SchemePanesProps {
  palette: Palette;
  /** 枠の見出しに添える、何の枠か（「配色」「見本」） */
  subject: string;
  children: (scheme: Scheme, colors: SchemeColors) => ReactNode;
}

/**
 * ライトとダークを並べて見せる枠。枠ごとにその表示の配色を渡すので、中の部品はその配色で描かれる
 * （ページ全体がどちらの表示でも、2 つの枠は変わらない）。
 */
export function SchemePanes({ palette, subject, children }: SchemePanesProps): ReactNode {
  return (
    <div className="i-panes">
      {SCHEMES.map((scheme) => (
        <section key={scheme} className="i-pane" style={themeStyle(palette[scheme], scheme)} aria-label={`${SCHEME_LABELS[scheme]}の${subject}`}>
          <h3 className="i-pane-title">{SCHEME_LABELS[scheme]}</h3>
          {children(scheme, palette[scheme])}
        </section>
      ))}
    </div>
  );
}
