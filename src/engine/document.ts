/**
 * 書き出す YAML の形。配色（colors）だけでなく、それを導いた設定（seed / settings）と、
 * 基準を満たす根拠（standard / evidence）を一緒に出す。
 */
import { requirement, roundLc, truncateRatio, type Check } from './evidence';
import { ROLES, SCHEMES, harmonyOf, type Scheme, type SchemeColors } from './palette';
import { allChecks, type Result } from './result';
import { toYaml, type YamlValue } from './yaml';

/** 書き出しの形の版。キーを変えたら上げる。 */
export const DOCUMENT_VERSION = 1;
export const SITE_URL = 'https://hiroki-abe-58.github.io/iroro/';

const colorsOf = (colors: SchemeColors): YamlValue => Object.fromEntries(ROLES.map((role) => [role, colors[role]]));

const evidenceOf = (checks: readonly Check[]): YamlValue =>
  checks.map((check) => ({
    fg: check.fg,
    bg: check.bg,
    kind: check.kind,
    ratio: truncateRatio(check.ratio),
    min: check.min,
    criterion: check.criterion,
    'apca-lc': roundLc(check.apca),
    pass: check.pass,
  }));

const bySchemes = (pick: (scheme: Scheme) => YamlValue): YamlValue =>
  Object.fromEntries(SCHEMES.map((scheme) => [scheme, pick(scheme)]));

export function toDocument({ settings, palette, checks }: Result): YamlValue {
  const text = requirement('text', settings.level);
  const nonText = requirement('non-text', settings.level);
  return {
    iroro: DOCUMENT_VERSION,
    seed: settings.seed,
    settings: {
      harmony: harmonyOf(settings.accentShift)?.id ?? 'custom',
      'accent-hue-shift': settings.accentShift,
      level: settings.level,
      tint: settings.tint,
    },
    standard: {
      name: 'WCAG 2.2',
      level: settings.level,
      text: { criterion: text.criterion, 'min-ratio': text.min },
      'non-text': { criterion: nonText.criterion, 'min-ratio': nonText.min },
    },
    colors: bySchemes((scheme) => colorsOf(palette[scheme])),
    evidence: bySchemes((scheme) => evidenceOf(checks[scheme])),
  };
}

export function toYamlDocument(result: Result): string {
  const checks = allChecks(result);
  const failed = checks.filter((check) => !check.pass).length;
  const verdict =
    failed === 0
      ? `evidence の ${String(checks.length)} 組すべてが WCAG 2.2 レベル ${result.settings.level} の基準を満たす。`
      : `evidence の ${String(checks.length)} 組のうち ${String(failed)} 組が WCAG 2.2 レベル ${result.settings.level} の基準を満たしていない。`;
  return toYaml(toDocument(result), [
    `iroro の配色設定（${SITE_URL}）`,
    `好きな色 ${result.settings.seed} から導いた。${verdict}`,
    'evidence の bg は、その色が載る面のうち比がいちばん小さい面。apca-lc は参考値で、合否には使わない。',
  ]);
}
