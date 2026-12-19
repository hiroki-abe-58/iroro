import type { ReactNode } from 'react';

import type { Check } from '../engine/evidence';
import { BASE_ROLES, FAMILIES, familyRoles, type Family, type Role, type SchemeColors } from '../engine/palette';
import type { Result } from '../engine/result';
import { HexButton } from './HexButton';
import { BASE_LABELS, FAMILY_LABELS, formatRatio } from './labels';
import { SchemePanes } from './SchemePanes';

type Checks = ReadonlyMap<Role, Check>;

/** 比の印。適合か不適合かを、色だけでなく文字でも伝える。 */
function Ratio({ check }: { check: Check | undefined }): ReactNode {
  if (!check) return null;
  return (
    <span className="i-ratio" data-pass={check.pass ? '' : undefined}>
      {formatRatio(check.ratio)}
      <span className="i-sr-only">{check.pass ? '（適合）' : '（不適合）'}</span>
    </span>
  );
}

function RoleValue({ role, hex }: { role: Role; hex: string }): ReactNode {
  return (
    <span className="i-role-value">
      <code className="i-role-name">{role}</code>
      <HexButton role={role} hex={hex} />
    </span>
  );
}

/** 面積の目安。ベース 70・メイン 25・アクセント 5。 */
function Proportion({ colors }: { colors: SchemeColors }): ReactNode {
  return (
    <figure className="i-proportion">
      <div className="i-proportion-bar" aria-hidden="true">
        <span style={{ flexGrow: 70, background: colors.background }} />
        <span style={{ flexGrow: 25, background: colors.main }} />
        <span style={{ flexGrow: 5, background: colors.accent }} />
      </div>
      <figcaption>面積の目安は、ベース 70：メイン 25：アクセント 5</figcaption>
    </figure>
  );
}

function BaseList({ colors, checks }: { colors: SchemeColors; checks: Checks }): ReactNode {
  return (
    <div className="i-block">
      <h4 className="i-block-title">ベース</h4>
      <ul className="i-base">
        {BASE_ROLES.map((role) => (
          <li key={role}>
            <span className="i-chip" style={{ background: colors[role] }} aria-hidden="true" />
            <span className="i-base-text">
              <span className="i-base-label">{BASE_LABELS[role]}</span>
              <code className="i-role-name">{role}</code>
            </span>
            <Ratio check={checks.get(role)} />
            <HexButton role={role} hex={colors[role]} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 塗りと、その上の文字。見本の「Aa」は、その 2 色で描く。 */
function Tile({ fill, on, colors, checks }: { fill: Role; on: Role; colors: SchemeColors; checks: Checks }): ReactNode {
  return (
    <div className="i-tile-column">
      <div className="i-tile" style={{ background: colors[fill], color: colors[on] }}>
        <span className="i-tile-sample" aria-hidden="true">
          Aa
        </span>
        <Ratio check={checks.get(on)} />
      </div>
      <RoleValue role={fill} hex={colors[fill]} />
      <RoleValue role={on} hex={colors[on]} />
    </div>
  );
}

function FamilyBlock({ family, colors, checks }: { family: Family; colors: SchemeColors; checks: Checks }): ReactNode {
  const [color, on, soft, onSoft] = familyRoles(family);
  return (
    <div className="i-block">
      <h4 className="i-block-title">
        {FAMILY_LABELS[family]}
        <span className="i-block-note">
          面の上の文字として <Ratio check={checks.get(color)} />
        </span>
      </h4>
      <div className="i-tiles">
        <Tile fill={color} on={on} colors={colors} checks={checks} />
        <Tile fill={soft} on={onSoft} colors={colors} checks={checks} />
      </div>
    </div>
  );
}

export function PaletteSection({ result }: { result: Result }): ReactNode {
  return (
    <SchemePanes palette={result.palette} subject="配色">
      {(scheme, colors) => {
        const checks: Checks = new Map(result.checks[scheme].map((check) => [check.fg, check]));
        return (
          <>
            <Proportion colors={colors} />
            <BaseList colors={colors} checks={checks} />
            <div className="i-families">
              {FAMILIES.map((family) => (
                <FamilyBlock key={family} family={family} colors={colors} checks={checks} />
              ))}
            </div>
          </>
        );
      }}
    </SchemePanes>
  );
}
