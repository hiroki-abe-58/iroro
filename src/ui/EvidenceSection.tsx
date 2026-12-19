import { Tabs } from '@genelab/gassan';
import type { ReactNode } from 'react';

import { roundLc, type Check } from '../engine/evidence';
import { SCHEMES, type Scheme, type SchemeColors } from '../engine/palette';
import type { Result } from '../engine/result';
import { KIND_LABELS, SCHEME_LABELS, formatRatio } from './labels';

function RoleCell({ role, hex }: { role: string; hex: string }): ReactNode {
  return (
    <>
      <code className="i-role-name">{role}</code>
      <span className="i-hex">{hex}</span>
    </>
  );
}

function EvidenceTable({ scheme, colors, checks }: { scheme: Scheme; colors: SchemeColors; checks: readonly Check[] }): ReactNode {
  return (
    <div className="i-table-wrap">
      <table className="i-table">
        <caption className="i-sr-only">{SCHEME_LABELS[scheme]}の配色のコントラスト比</caption>
        <thead>
          <tr>
            <th scope="col">見本</th>
            <th scope="col">前景</th>
            <th scope="col">背景（最も厳しい面）</th>
            <th scope="col">種類</th>
            <th scope="col" className="i-num">
              比
            </th>
            <th scope="col" className="i-num">
              基準
            </th>
            <th scope="col" className="i-num">
              APCA Lc
            </th>
            <th scope="col">判定</th>
          </tr>
        </thead>
        <tbody>
          {checks.map((check) => (
            <tr key={check.fg}>
              <td>
                <span className="i-sample" style={{ background: colors[check.bg], color: colors[check.fg] }} aria-hidden="true">
                  {check.kind === 'text' ? 'Aa' : <span className="i-sample-line" />}
                </span>
              </td>
              <td>
                <RoleCell role={check.fg} hex={colors[check.fg]} />
              </td>
              <td>
                <RoleCell role={check.bg} hex={colors[check.bg]} />
              </td>
              <td>{KIND_LABELS[check.kind]}</td>
              <td className="i-num">{formatRatio(check.ratio)}</td>
              <td className="i-num">
                {String(check.min)}:1 以上
                <span className="i-criterion">達成基準 {check.criterion}</span>
              </td>
              <td className="i-num">{roundLc(check.apca).toFixed(1)}</td>
              <td>
                <span className="i-verdict" data-pass={check.pass ? '' : undefined}>
                  {check.pass ? '適合' : '不適合'}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface EvidenceSectionProps {
  result: Result;
  /** はじめに開く表（いま見ている表示） */
  scheme: Scheme;
}

export function EvidenceSection({ result, scheme }: EvidenceSectionProps): ReactNode {
  return (
    <Tabs
      label="表示"
      variant="pill"
      defaultValue={scheme}
      items={SCHEMES.map((item) => {
        const checks = result.checks[item];
        return {
          value: item,
          label: `${SCHEME_LABELS[item]}（${String(checks.filter((check) => check.pass).length)} / ${String(checks.length)}）`,
          content: <EvidenceTable scheme={item} colors={result.palette[item]} checks={checks} />,
        };
      })}
    />
  );
}
