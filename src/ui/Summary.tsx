import type { ReactNode } from 'react';

import { contrastRatio } from '../engine/color';
import { SCHEMES, type Scheme } from '../engine/palette';
import { allChecks, type Result } from '../engine/result';
import { SCHEME_LABELS, formatRatio } from './labels';

/** 好きな色が、その表示でどう扱われたか。そのまま使えたか、基準に届くまで明度を動かしたか。 */
function SeedNote({ result, scheme }: { result: Result; scheme: Scheme }): ReactNode {
  const { seed } = result.settings;
  const colors = result.palette[scheme];
  const check = result.checks[scheme].find((item) => item.fg === 'main');
  if (!check) return null;
  const kept = colors.main === seed;
  return (
    <li className="i-seed-note">
      <span className="i-seed-note-scheme">{SCHEME_LABELS[scheme]}</span>
      <span className="i-seed-note-chips" aria-hidden="true">
        <span className="i-chip" style={{ background: seed }} />
        {kept ? null : (
          <>
            <span className="i-arrow">→</span>
            <span className="i-chip" style={{ background: colors.main }} />
          </>
        )}
      </span>
      <span>
        {kept ? (
          <>
            好きな色 <code>{seed}</code> を、そのままメインに使える（面の上で {formatRatio(check.ratio)}）。
          </>
        ) : (
          <>
            好きな色 <code>{seed}</code> は面の上で {formatRatio(contrastRatio(seed, colors[check.bg]))}。基準の {String(check.min)}:1
            に届くまで、色相を保ったまま{scheme === 'light' ? '暗く' : '明るく'}して <code>{colors.main}</code> にした（
            {formatRatio(check.ratio)}）。
          </>
        )}
      </span>
    </li>
  );
}

/** 結果の要約。まず合否、次に好きな色の扱い。 */
export function Summary({ result }: { result: Result }): ReactNode {
  const checks = allChecks(result);
  const passed = checks.filter((check) => check.pass).length;
  const ok = passed === checks.length;
  return (
    <div className="i-summary" data-pass={ok ? '' : undefined}>
      <p className="i-summary-verdict">
        <span className="i-verdict" data-pass={ok ? '' : undefined}>
          {ok ? '適合' : '不適合あり'}
        </span>
        <strong>
          {ok
            ? `${String(checks.length)} 組すべてが、WCAG 2.2 レベル ${result.settings.level} のコントラスト比を満たす`
            : `${String(checks.length)} 組のうち ${String(checks.length - passed)} 組が、WCAG 2.2 レベル ${result.settings.level} に届いていない`}
        </strong>
      </p>
      <ul className="i-seed-notes">
        {SCHEMES.map((scheme) => (
          <SeedNote key={scheme} result={result} scheme={scheme} />
        ))}
      </ul>
    </div>
  );
}
